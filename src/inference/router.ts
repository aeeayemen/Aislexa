import type {
  AgentNode,
  BYOKConfig,
  InferenceMode,
} from '../types/agentWeb';
import { CATALOG } from '../data/catalog';

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: string;
    properties?: Record<string, unknown>;
    required?: string[];
  };
}

export interface AgentCallParams {
  agent: AgentNode;
  userPrompt: string;
  conversationHistory?: Array<{ role: string; content: string }>;
  availableTools: ToolDefinition[];
  mode: InferenceMode;
  byokConfig: BYOKConfig;
  onStreamChunk?: (chunk: string) => void;
  sessionContext?: Record<string, unknown>;
}

export interface AgentCallResponse {
  content: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    args: Record<string, unknown>;
  }>;
}

export class InferenceRouter {
  /**
   * Dispatches agent reasoning and tool selection to either Demo Simulator or BYOK Router
   */
  public static async executeAgentStep(params: AgentCallParams): Promise<AgentCallResponse> {
    if (params.mode === 'byok' && params.byokConfig.apiKey) {
      return await this.callBYOKRouter(params);
    }
    return await this.callDemoEngine(params);
  }

  /**
   * Deterministic zero-friction interactive simulation engine for Aislexa Smart Retail
   */
  private static async callDemoEngine(params: AgentCallParams): Promise<AgentCallResponse> {
    const { agent, userPrompt, conversationHistory, availableTools, onStreamChunk, sessionContext } = params;
    const norm = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").trim();
    const lower = norm(userPrompt);

    // Small delay to simulate streaming tokens
    const streamText = async (text: string) => {
      if (!onStreamChunk) return;
      const words = text.split(' ');
      for (let i = 0; i < words.length; i++) {
        onStreamChunk(words[i] + (i === words.length - 1 ? '' : ' '));
        await new Promise((r) => setTimeout(r, 12));
      }
    };

    // 1. shopping_concierge / order_concierge (front_man) reasoning
    if (agent.agent_id === 'shopping_concierge' || agent.agent_id === 'order_concierge') {
      const hasAddItemToCart = availableTools.some((t) => t.name === 'add_item_to_cart' || t.name === 'add_to_cart');
      const actionName = availableTools.some((t) => t.name === 'add_item_to_cart') ? 'add_item_to_cart' : 'add_to_cart';

      // Detect recent conversation context (e.g. did assistant just ask which item to add?)
      const lastAssistantMsg = [...(conversationHistory || [])].reverse().find((m) => m.role === 'assistant')?.content || '';
      const isFollowUpToClarification =
        lastAssistantMsg.includes('Which specific item') ||
        lastAssistantMsg.includes('matching your description') ||
        lastAssistantMsg.includes('items in our catalog matching');

      let rememberedSize: 'S' | 'M' | 'L' | 'XL' | 'One Size' = 'M';
      const sizeMatch = lastAssistantMsg.match(/size \*\*([A-Za-z0-9\s]+)\*\*/i);
      if (sizeMatch && sizeMatch[1]) {
        const parsedSize = sizeMatch[1].trim();
        if (['S', 'M', 'L', 'XL', 'One Size'].includes(parsedSize)) {
          rememberedSize = parsedSize as 'S' | 'M' | 'L' | 'XL' | 'One Size';
        }
      }

      // Check if user specified size in current prompt
      let detectedSize: 'S' | 'M' | 'L' | 'XL' | 'One Size' = rememberedSize;
      if (lower.includes('size xl') || lower.includes('extra large')) detectedSize = 'XL';
      else if (lower.includes('size l') || lower.includes('large')) detectedSize = 'L';
      else if (lower.includes('size s') || lower.includes('small')) detectedSize = 'S';
      else if (lower.includes('size m') || lower.includes('medium')) detectedSize = 'M';
      else if (lower.includes('one size')) detectedSize = 'One Size';

      // Check for Direct Product Match or Selection in catalog
      let directProduct: typeof CATALOG[0] | undefined = undefined;

      // 1. Exact SKU match
      directProduct = CATALOG.find((p) => norm(p.id) === lower);

      // 2. Exact or near-exact product title match
      if (!directProduct) {
        directProduct = CATALOG.find((p) => {
          const pName = norm(p.name);
          return lower === pName || (lower.length >= 8 && pName.includes(lower)) || (pName.length >= 8 && lower.includes(pName));
        });
      }

      // 3. Selection by index or ordinal in follow-up clarification (e.g. "1", "#1", "first", "second", "2")
      if (!directProduct && isFollowUpToClarification) {
        const previousSkus = [...lastAssistantMsg.matchAll(/SKU:\s*`([^`]+)`/g)].map((m) => m[1]);
        if (lower === '1' || lower === '#1' || lower.includes('first') || lower.includes('1st') || lower === 'option 1' || lower === 'item 1') {
          if (previousSkus.length > 0) {
            directProduct = CATALOG.find((p) => p.id === previousSkus[0]);
          }
        } else if (lower === '2' || lower === '#2' || lower.includes('second') || lower.includes('2nd') || lower === 'option 2' || lower === 'item 2') {
          if (previousSkus.length > 1) {
            directProduct = CATALOG.find((p) => p.id === previousSkus[1]);
          }
        } else if (lower === '3' || lower === '#3' || lower.includes('third') || lower.includes('3rd') || lower === 'option 3' || lower === 'item 3') {
          if (previousSkus.length > 2) {
            directProduct = CATALOG.find((p) => p.id === previousSkus[2]);
          }
        }
      }

      // If user directly provided the product or answered a clarification without saying "search" or "filter", execute add_item_to_cart!
      const isExplicitSearchVerb = lower.startsWith('search') || lower.startsWith('filter') || lower.startsWith('find');
      if (directProduct && (!isExplicitSearchVerb || isFollowUpToClarification || lower.includes('add'))) {
        const confirmText = `Great selection! Preparing to add **${directProduct.name}** (SKU: \`${directProduct.id}\`) to your cart.\n\n` +
          `- **Selected Size:** ${detectedSize}\n` +
          `- **Price:** $${directProduct.price.toFixed(2)} (Rollback Deal)\n` +
          `- **Stock Available:** In stock (${directProduct.stock} units)\n\n` +
          `I am now requesting to execute the verified \`${actionName}\` write site action. A security confirmation dialog will prompt you to confirm before modifying your cart.`;

        await streamText(confirmText);

        if (hasAddItemToCart) {
          return {
            content: confirmText,
            toolCalls: [
              {
                id: 'call_' + Math.random().toString(36).substring(2, 9),
                name: actionName,
                args: {
                  sku: directProduct.id,
                  size: detectedSize,
                  quantity: '1',
                },
              },
            ],
          };
        }

        return { content: confirmText };
      }

      // Scenario A0: Package & Shipment Tracking lookup via ShipVex peer network
      const svxCodeMatch = userPrompt.match(/SVX-[A-Za-z0-9-]+/i);
      const isTrackingQuery =
        Boolean(svxCodeMatch) ||
        ((lower.includes('track') || lower.includes('status') || lower.includes('where is')) &&
          (lower.includes('order') || lower.includes('package') || lower.includes('shipment') || lower.includes('delivery')));

      if (isTrackingQuery) {
        const trackingNum = svxCodeMatch ? svxCodeMatch[0].toUpperCase() : 'SVX-84920';
        const text = `As **Aislexa Shopping Concierge**, I have located your order fulfillment record. To retrieve live GPS transit telemetry and official checkpoint milestones, I am delegating to our carrier partner (**shipvex_shipping** via ShipVex Logistics).`;
        await streamText(text);

        const peerToolName = availableTools.some((t) => t.name === 'shipvex_shipping')
          ? 'shipvex_shipping'
          : 'shipping_estimator';

        return {
          content: text,
          toolCalls: [
            {
              id: 'call_' + Math.random().toString(36).substring(2, 9),
              name: peerToolName,
              args: {
                tracking_number: trackingNum,
                destination_city: String(sessionContext?.destination_city || 'Austin, TX'),
              },
            },
          ],
        };
      }

      // Scenario A: Shipping / Delivery rate estimate via peer network
      if (
        lower.includes('shipping') ||
        lower.includes('delivery') ||
        lower.includes('carrier') ||
        lower.includes('peer') ||
        lower.includes('estimate') ||
        lower.includes('shipvex') ||
        lower.includes('swiftroute') ||
        lower.includes('freight')
      ) {
        const text = `As **Aislexa Shopping Concierge**, I have reviewed your cart. To provide live multi-carrier freight quotes and guaranteed delivery SLAs, I am delegating to our external logistics peer network (**shipvex_shipping** via ShipVex Logistics).`;
        await streamText(text);

        const peerToolName = availableTools.some((t) => t.name === 'shipvex_shipping')
          ? 'shipvex_shipping'
          : 'shipping_estimator';

        const estWeight = Number(sessionContext?.package_weight_kg) || 1.25;
        const subtotal = Number(sessionContext?.order_subtotal) || 25;
        const totalItems = Number(sessionContext?.item_count) || 1;
        const itemsSummary = String(sessionContext?.cart_items_summary || '1x item');
        const destCity = String(sessionContext?.destination_city || 'Austin, TX');

        return {
          content: text,
          toolCalls: [
            {
              id: 'call_' + Math.random().toString(36).substring(2, 9),
              name: peerToolName,
              args: {
                destination_city: destCity,
                package_weight_kg: estWeight,
                order_subtotal: subtotal,
                item_count: totalItems,
                cart_items_summary: itemsSummary,
                postal_code: '12211',
              },
            },
          ],
        };
      }

      // Scenario B: Returns, warranty, exchanges, or product care policy
      if (
        lower.includes('return') ||
        lower.includes('warranty') ||
        lower.includes('guarantee') ||
        lower.includes('exchange') ||
        lower.includes('wash') ||
        lower.includes('care') ||
        lower.includes('policy')
      ) {
        const text = `As **Shopping Concierge**, I am delegating your policy, warranty, and garment maintenance inquiry to our dedicated **customer_support_agent** for verified store standards.`;
        await streamText(text);

        const supportAgentName = availableTools.some((t) => t.name === 'customer_support_agent')
          ? 'customer_support_agent'
          : availableTools.some((t) => t.name === 'customer_support')
          ? 'customer_support'
          : 'customer_support_lookup';

        return {
          content: text,
          toolCalls: [
            {
              id: 'call_' + Math.random().toString(36).substring(2, 9),
              name: supportAgentName,
              args: {
                inquiry: userPrompt,
              },
            },
          ],
        };
      }

      // Scenario C: Search and filter catalog (e.g. "Find me a breathable jacket under $60", "show me footwear", "filter by home")
      if (
        (lower.includes('find') ||
          lower.includes('search') ||
          lower.includes('show') ||
          lower.includes('filter') ||
          lower.includes('browse') ||
          lower.includes('under $') ||
          lower.includes('under ')) &&
        !lower.includes('add')
      ) {
        let extractedQuery = '';
        let category: string | undefined = undefined;
        let maxPrice: number | undefined = undefined;

        if (lower.includes('jacket') || lower.includes('trench') || lower.includes('coat')) extractedQuery = 'trench';
        else if (lower.includes('linen') || lower.includes('overshirt')) extractedQuery = 'linen';
        else if (lower.includes('shoes') || lower.includes('sneaker') || lower.includes('footwear')) extractedQuery = 'sneakers';
        else if (lower.includes('dress')) extractedQuery = 'dress';
        else if (lower.includes('blanket')) extractedQuery = 'blanket';
        else if (lower.includes('mug')) extractedQuery = 'mug';
        else if (lower.includes('chino') || lower.includes('trouser')) extractedQuery = 'chino';
        else {
          extractedQuery = lower
            .replace(/(find|search|show|filter|browse|me|the|a|for)/g, '')
            .trim();
        }

        if (lower.includes('under $60') || lower.includes('under 60')) maxPrice = 60;
        else if (lower.includes('under $50') || lower.includes('under 50')) maxPrice = 50;
        else if (lower.includes('under $100') || lower.includes('under 100')) maxPrice = 100;

        if (lower.includes("men's") || lower.includes('men')) category = "Men's Apparel";
        else if (lower.includes("women's") || lower.includes('women')) category = "Women's Apparel";
        else if (lower.includes('footwear') || lower.includes('shoes')) category = 'Footwear';
        else if (lower.includes('home') || lower.includes('essentials')) category = 'Home Essentials';
        else if (lower.includes('accessories')) category = 'Accessories';

        const text = `Filtering the live Aislexa storefront for your request: **"${userPrompt}"**.\n\nApplying interactive filter criteria to update the product grid in real-time...`;
        await streamText(text);

        return {
          content: text,
          toolCalls: [
            {
              id: 'call_' + Math.random().toString(36).substring(2, 9),
              name: 'search_and_filter_catalog',
              args: {
                query: extractedQuery || undefined,
                category,
                max_price: maxPrice,
              },
            },
          ],
        };
      }

      // Scenario D: Add Item to Cart (Smart Fuzzy & Direct Catalog Matching)
      let size: 'S' | 'M' | 'L' | 'XL' | 'One Size' = detectedSize;

      // Clean prompt to extract the target item phrase
      const cleaned = lower
        .replace(/add/g, '')
        .replace(/the/g, '')
        .replace(/to my cart/g, '')
        .replace(/to cart/g, '')
        .replace(/in my cart/g, '')
        .replace(/in size [a-z0-9\s]+/g, '')
        .replace(/size [a-z0-9\s]+/g, '')
        .replace(/please/g, '')
        .trim();

      // 1. Direct or Substring Matches in Catalog
      let matches = CATALOG.filter((p) => {
        const pName = norm(p.name);
        const pId = norm(p.id);
        return pName.includes(cleaned) || pId === cleaned;
      });

      // 2. If no direct full match, match individual key descriptive words
      if (matches.length === 0 && cleaned.length > 0) {
        const words = cleaned.split(/\s+/).filter((w) => w.length > 2);
        if (words.length > 0) {
          matches = CATALOG.filter((p) => {
            const pText = norm(p.name + ' ' + p.description + ' ' + p.department + ' ' + p.category + ' ' + p.specs);
            return words.some((w) => pText.includes(w));
          });
        }
      }

      // 3. Fallback checks for common shortcuts
      if (matches.length === 0) {
        if (lower.includes('linen') || lower.includes('overshirt')) {
          const found = CATALOG.find((p) => p.id === 'overshirt-01');
          if (found) matches.push(found);
        } else if (lower.includes('chino') || lower.includes('trouser')) {
          const found = CATALOG.find((p) => p.id === 'chino-02');
          if (found) matches.push(found);
        } else if (lower.includes('blazer')) {
          const found = CATALOG.find((p) => p.id === 'blazer-03');
          if (found) matches.push(found);
        } else if (lower.includes('sneaker') || lower.includes('shoe')) {
          const found = CATALOG.find((p) => p.id === 'sneakers-07');
          if (found) matches.push(found);
        }
      }

      // CASE 1: Product NOT found in catalog
      if (matches.length === 0) {
        const notFoundText = `I searched our Aislexa catalog for **"${cleaned || userPrompt}"**, but could not find a matching item in stock.\n\nWe currently carry popular essentials across **Clothing & Apparel**, **Footwear**, **Electronics**, and **Home & Kitchen**. Would you like me to show you our available shirts and jackets instead?`;
        await streamText(notFoundText);
        return { content: notFoundText };
      }

      // CASE 2: Multiple products match the description (Ambiguous / General query)
      if (matches.length > 1 && !matches.some((p) => norm(p.name) === cleaned)) {
        const multiText = `I found **${matches.length} items** in our catalog matching your description:\n\n` +
          matches.slice(0, 3).map((p, i) => `${i + 1}. **${p.name}** — **$${p.price.toFixed(2)}** (SKU: \`${p.id}\`)`).join('\n') +
          `\n\nWhich specific item would you like me to add to your cart in size **${size}**?`;
        await streamText(multiText);
        return { content: multiText };
      }

      // CASE 3: Single clear match found (Request Add with Confirmation)
      const targetProduct = matches[0];
      const foundText = `I found a top match: **${targetProduct.name}** (SKU: \`${targetProduct.id}\`).\n\n- **Selected Size:** ${size}\n- **Price:** $${targetProduct.price.toFixed(2)} (Rollback Deal)\n- **Stock Status:** In stock (${targetProduct.stock} units)\n\nI am now requesting to execute the verified \`${actionName}\` write site action. A security confirmation dialog will prompt you to confirm before modifying your cart.`;
      await streamText(foundText);

      if (hasAddItemToCart) {
        return {
          content: foundText,
          toolCalls: [
            {
              id: 'call_' + Math.random().toString(36).substring(2, 9),
              name: actionName,
              args: {
                sku: targetProduct.id,
                size,
                quantity: '1',
              },
            },
          ],
        };
      }

      return { content: foundText };
    }

    // 2. customer_support_agent / customer_support reasoning
    if (agent.agent_id === 'customer_support_agent' || agent.agent_id === 'customer_support') {
      const text = `### 🛍️ Aislexa Customer Care & Policy Guide\n\n- 🔄 **30-Day Hassle-Free Returns:** Returns and exchanges are completely free within 30 days of delivery. Prepaid QR return labels are available with instant scan refunds.\n- 🛡️ **1-Year Quality Assurance Guarantee:** All apparel, footwear, and home items carry our full replacement warranty against material or manufacturing defects.\n- 🧼 **Merino Wool & Linen Garment Care:** Merino knitwear should be hand-washed cold with wool detergent and laid flat to dry. Linen and cotton garments are pre-shrunk and safe for gentle machine wash.\n- 🚚 **Fast Shipping Promise:** Free standard ground shipping on orders over $35. Same-day pickup is available on eligible essentials.\n\n*All policies verified under Aislexa Worldwide Agentic Web MVP 0.3 standards.*`;
      await streamText(text);

      return {
        content: text,
      };
    }

    // 3. rate_calculator / delivery_advisor (ShipVex Logistics Peer Network)
    if (
      agent.agent_id === 'rate_calculator' ||
      agent.agent_id === 'delivery_advisor' ||
      agent.agent_id === 'shipvex_shipping' ||
      agent.agent_id === 'shipping_estimator'
    ) {
      let trackingNum: string | null = null;
      let dest = 'New York, NY 10118';
      let weight = 1.25;
      let subtotal = 25.0;
      let itemCount = 1;
      let itemsSummary = '';

      try {
        const parsed = JSON.parse(userPrompt);
        if (parsed.tracking_number) trackingNum = String(parsed.tracking_number);
        else if (parsed.permitted_context?.tracking_number) trackingNum = String(parsed.permitted_context.tracking_number);
        if (parsed.destination_city) dest = String(parsed.destination_city);
        if (parsed.package_weight_kg) weight = Number(parsed.package_weight_kg) || weight;
        if (parsed.order_subtotal !== undefined) subtotal = Number(parsed.order_subtotal);
        else if (parsed.permitted_context?.order_subtotal !== undefined) subtotal = Number(parsed.permitted_context.order_subtotal);
        if (parsed.item_count) itemCount = Number(parsed.item_count);
        else if (parsed.permitted_context?.item_count) itemCount = Number(parsed.permitted_context.item_count);
        if (parsed.cart_items_summary) itemsSummary = String(parsed.cart_items_summary);
        else if (parsed.permitted_context?.cart_items_summary) itemsSummary = String(parsed.permitted_context.cart_items_summary);
      } catch {
        // userPrompt was plain text
      }

      if (!trackingNum) {
        const match = userPrompt.match(/SVX-[A-Za-z0-9-]+/i);
        if (match) trackingNum = match[0].toUpperCase();
      }

      // If this is a tracking inquiry, return live GPS checkpoints and transit milestone:
      if (trackingNum) {
        const cleanId = trackingNum.toUpperCase();
        let targetCity = dest || 'New York, NY 10118, 350 Fifth Ave';
        if (cleanId.includes('JED')) targetCity = 'San Francisco, CA 94102, SoMa District, San Francisco';
        else if (cleanId.includes('DMM')) targetCity = 'Chicago, IL 60601';
        else if (cleanId.includes('DXB')) targetCity = 'Dubai Marina Logistics Hub';

        let seed = 0;
        for (let i = 0; i < cleanId.length; i++) {
          seed = (seed * 31 + cleanId.charCodeAt(i)) % 100000;
        }

        const stepMod = seed % 3;
        const step: number = stepMod === 0 ? 2 : stepMod === 1 ? 3 : 4;
        const isAir = seed % 2 === 0;
        const carrier = isAir ? 'ShipVex Air Express (Partner: DHL)' : 'ShipVex Ground Logistics';
        const service = isAir ? 'Priority Air Express (1–2 Days)' : 'Standard Ground (3–5 Days)';
        const weightKg = (1.2 + (seed % 30) / 10).toFixed(2);
        const eta = step === 4 ? 'Today by 6:00 PM' : step === 3 ? 'Tomorrow by 2:00 PM' : 'In 2 Business Days';
        const status =
          step === 2
            ? 'Carrier Pickup — Package Scanned at Central Sorting Depot'
            : step === 3
            ? 'In Transit — Processing at Regional Hub · Customs Cleared'
            : 'Out for Delivery — Dispatched with Local Courier Van';

        const step1 = '✅ 1. Manifest Created';
        const step2 = step >= 2 ? '✅ 2. Carrier Pickup' : '⚪ 2. Carrier Pickup';
        const step3 = step >= 3 ? '✅ 3. In Transit Hub' : (step === 2 ? '🔵 **3. In Transit Hub (NEXT)**' : '⚪ 3. In Transit Hub');
        const step4 = step >= 4 ? '✅ 4. Out for Delivery' : (step === 3 ? '🔵 **4. Out for Delivery (NEXT)**' : '⚪ 4. Out for Delivery');
        const step5 = step === 5 ? '✅ 5. Delivered' : '⚪ 5. Delivered';

        const trackingReportText = `\n\n### 📍 ShipVex Real-Time Shipment Tracking
**Peer Network:** \`shipvex_shipping\` | **Agent:** \`${agent.agent_id}\`
**Tracking ID:** \`${cleanId}\` | **Carrier Partner:** ${carrier}
**Service Tier:** ${service}
**Destination:** **${targetCity}** · Package Weight: **${weightKg} kg**

---

#### 🚀 Shipment Progress (Step ${step}/5):
${step1} ➔ ${step2} ➔ ${step3} ➔ ${step4} ➔ ${step5}

- 📦 **Current Carrier Status:** **${status}**
- ⏰ **Estimated Delivery Window:** **${eta}**
- 🛡️ **Proof of Custody:** Package weight scan and security seal verified at Central Logistics Hub.
- 📲 **Live GPS Courier Link:** [Inspect Live Status in ShipVex](https://shipvex-logistics-peer.onrender.com#tracking?id=${encodeURIComponent(cleanId)})

*Real-time logistics telematics verified under Worldwide Agentic Web MVP Profile 0.3 peer protocol.*`;

        await streamText(trackingReportText);
        return { content: trackingReportText };
      }

      // Check sessionContext as fallback
      if (sessionContext) {
        if (sessionContext.order_subtotal !== undefined) subtotal = Number(sessionContext.order_subtotal);
        if (sessionContext.package_weight_kg) weight = Number(sessionContext.package_weight_kg);
        if (sessionContext.item_count) itemCount = Number(sessionContext.item_count);
        if (sessionContext.cart_items_summary) itemsSummary = String(sessionContext.cart_items_summary);
      }

      // Dynamic calculations based on live cart subtotal:
      const qualifiesFree = subtotal >= 100;
      const groundCost = qualifiesFree ? 0 : 8.50;
      const airExpressCost = Number((14.50 + (weight > 1 ? (weight - 1) * 3 : 0)).toFixed(2));
      const sameDayCost = Number((24.00 + (weight > 1 ? (weight - 1) * 4.5 : 0)).toFixed(2));
      const neededForFree = Math.max(0, 100 - subtotal);

      const groundNotice = qualifiesFree
        ? `**$0.00** *(FREE Ground Shipping — Qualified by $${subtotal.toFixed(2)} order subtotal!)*`
        : `**$${groundCost.toFixed(2)}** *(Add $${neededForFree.toFixed(2)} more to cart to qualify for FREE Ground Delivery)*`;

      const shippingQuoteText = `\n\n### 🚚 ShipVex Smart Logistics — Multi-Carrier Rates & SLA
**Peer Network:** \`shipvex_shipping\` | **Agent:** \`${agent.agent_id}\`
**Verified Route:** Central Distribution Hub ➔ **${dest}**
**Cargo Assessment:** **${itemCount} item(s)** (${itemsSummary || 'Apparel items'}) · Weight: **${weight.toFixed(2)} kg** · Subtotal: **$${subtotal.toFixed(2)}**

---

#### 📦 Calculated Shipping Tiers:
1. **⚡ Standard Ground (3–5 Business Days):** ${groundNotice}
2. **✈️ Priority Air Express (1–2 Business Days):** **$${airExpressCost.toFixed(2)}** *(Via ShipVex Air Express / DHL Partner)*
3. **🚀 Same-Day Priority Metro Dispatch:** **$${sameDayCost.toFixed(2)}** *(Orders placed prior to 2:00 PM cutoff)*

#### 📋 Fulfillment & Tracking Advisory:
- ⏰ **Dispatch Cutoff:** Same-day dispatch if confirmed before **2:00 PM local time**.
- 📲 **Live GPS Tracking:** Automated SMS & real-time courier link upon carrier handoff.
- 🛡️ **Protective Packaging:** Recyclable FSC-certified apparel mailers with moisture barriers.
- 💵 **Payment Options:** Contactless Mobile POS terminal available upon delivery.

*Compliant with Worldwide Agentic Web MVP Profile 0.3 peer logistics standards.*`;

      await streamText(shippingQuoteText);

      return {
        content: shippingQuoteText,
      };
    }

    // Fallback response
    const defaultResponse = `Agent [${agent.agent_id}] processed request successfully.`;
    await streamText(defaultResponse);
    return { content: defaultResponse };
  }

  /**
   * Real BYOK OpenAI-compatible router execution
   */
  private static async callBYOKRouter(params: AgentCallParams): Promise<AgentCallResponse> {
    const { agent, userPrompt, conversationHistory = [], availableTools, byokConfig, onStreamChunk } = params;

    const routerEndpoint = byokConfig.routerUrl.replace(/\/+$/, '') + '/chat/completions';

    const systemMessage = {
      role: 'system',
      content: `${agent.instruction}\n\nYou are operating in the Worldwide Agentic Web runtime as agent "${agent.agent_id}" for Aislexa Smart Retail.
- When customer requests adding to cart:
  1. If a single product clearly matches, or if the customer provides the product name/number in response to a clarification, invoke 'add_item_to_cart' with the exact SKU, size (preserving previous size choice), and quantity.
  2. If multiple products match or the query is general, list the matches and ask for clarification before adding.
  3. If no matching item exists, inform the customer politely and suggest available departments or alternatives.
- When customer searches or filters products, call 'search_and_filter_catalog'.
- When customer asks about policy, warranty, or returns, delegate to 'customer_support_agent' or call 'customer_support_lookup'.
- When customer asks about shipping rates, delegate to 'shipvex_shipping' or 'shipping_estimator'.`,
    };

    const messages = [
      systemMessage,
      ...conversationHistory,
      { role: 'user', content: userPrompt },
    ];

    const toolsPayload = availableTools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const bodyPayload: Record<string, unknown> = {
      model: byokConfig.model,
      messages,
      temperature: 0.2,
    };

    if (toolsPayload.length > 0) {
      bodyPayload.tools = toolsPayload;
      bodyPayload.tool_choice = 'auto';
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${byokConfig.apiKey.trim()}`,
      ...(byokConfig.customHeaders || {}),
    };

    try {
      const response = await fetch(routerEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPayload),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Router error HTTP ${response.status}: ${errText}`);
      }

      const data = await response.json();
      const choice = data.choices?.[0];
      const message = choice?.message;

      const content = message?.content || '';
      if (onStreamChunk && content) {
        onStreamChunk(content);
      }

      const toolCalls: Array<{ id: string; name: string; args: Record<string, unknown> }> = [];
      if (message?.tool_calls && Array.isArray(message.tool_calls)) {
        for (const tc of message.tool_calls) {
          let parsedArgs = {};
          try {
            parsedArgs = JSON.parse(tc.function.arguments);
          } catch {
            parsedArgs = { raw: tc.function.arguments };
          }
          toolCalls.push({
            id: tc.id,
            name: tc.function.name,
            args: parsedArgs,
          });
        }
      }

      return {
        content,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`BYOK Router Request Failed (${routerEndpoint}): ${msg}`);
    }
  }
}
