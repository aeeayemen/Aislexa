import type {
  SiteAction,
  SiteActionContext,
  SiteActionResult,
  ActionConfirmationRequest
} from '../types/agentWeb';
import { CATALOG } from '../data/catalog';
import type { ProductCategory } from '../data/catalog';

export interface StoreActionCallbacks {
  isAuthenticated?: () => boolean;
  onAddToCart?: (sku: string, size: 'S' | 'M' | 'L' | 'XL' | 'One Size', quantity: number) => void;
  onFilterCatalog?: (filter: {
    query?: string;
    category?: ProductCategory;
    maxPrice?: number;
    sortBy?: 'featured' | 'price-asc' | 'price-desc' | 'rating';
  }) => void;
  onPlaceOrder?: (orderInfo: Record<string, unknown>) => void;
  onTrackOrder?: (trackingOrOrderId: string) => void;
}

export type CartActionCallbacks = StoreActionCallbacks;

export class SiteActionRegistry {
  private actions: Map<string, SiteAction> = new Map();
  private confirmActionHandler?: (request: ActionConfirmationRequest) => Promise<boolean>;
  private storeCallbacks?: StoreActionCallbacks;

  constructor(
    confirmHandler?: (request: ActionConfirmationRequest) => Promise<boolean>,
    callbacks?: StoreActionCallbacks
  ) {
    this.confirmActionHandler = confirmHandler;
    this.storeCallbacks = callbacks;
    this.registerBuiltInActions();
  }

  public setConfirmationHandler(handler: (request: ActionConfirmationRequest) => Promise<boolean>) {
    this.confirmActionHandler = handler;
  }

  public setCartCallbacks(callbacks: StoreActionCallbacks) {
    this.storeCallbacks = callbacks;
  }

  public registerAction(action: SiteAction) {
    this.actions.set(action.name, action);
  }

  public getAction(name: string): SiteAction | undefined {
    return this.actions.get(name);
  }

  public listActions(): SiteAction[] {
    return Array.from(this.actions.values());
  }

  /**
   * Execute an action with schema validation and user confirmation if write action
   */
  public async executeAction(
    name: string,
    args: Record<string, unknown>,
    context: SiteActionContext
  ): Promise<SiteActionResult> {
    const action = this.actions.get(name);
    if (!action) {
      return {
        success: false,
        message: `Action "${name}" is not registered on this site.`,
      };
    }

    // If it's a write or mutating action, require explicit user confirmation
    if (action.effect === 'write') {
      let approved = false;
      if (this.confirmActionHandler) {
        approved = await new Promise<boolean>(async (resolve) => {
          let resolved = false;
          const safeResolve = (val: boolean) => {
            if (!resolved) {
              resolved = true;
              resolve(val);
            }
          };

          try {
            const resultPromise = this.confirmActionHandler!({
              id: 'act-' + Math.random().toString(36).substring(2, 9),
              actionName: name,
              effect: action.effect,
              targetDestination: `Aislexa Cart (${context.origin})`,
              payload: args,
              resolve: safeResolve,
            });

            if (resultPromise && typeof (resultPromise as any)?.then === 'function') {
              (resultPromise as Promise<boolean>).then(safeResolve).catch(() => safeResolve(false));
            }
          } catch {
            safeResolve(false);
          }
        });
      } else {
        approved = window.confirm(
          `[MANDATORY SECURITY CONFIRMATION]\nAgent requested write action: "${name}".\n\nPayload: ${JSON.stringify(args, null, 2)}\n\nAllow execution?`
        );
      }

      if (!approved) {
        return {
          success: false,
          message: `Shopper cancelled or denied confirmation for local write action "${name}". Cart was not modified.`,
        };
      }
    }

    try {
      return await action.handler(args, context);
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        message: `Action "${name}" failed during execution: ${errMessage}`,
      };
    }
  }

  private registerBuiltInActions() {
    // 1. add_item_to_cart (Write action with mandatory user confirmation)
    const addToCartHandler = async (args: Record<string, unknown>) => {
      if (this.storeCallbacks?.isAuthenticated && !this.storeCallbacks.isAuthenticated()) {
        return {
          success: false,
          message: '🔒 Sign-in required: You are currently browsing in Browse-Only Mode. Please sign in or create an account in Aislexa before adding items to your cart.',
        };
      }

      const sku = String(args.sku || '');
      const rawSize = String(args.size || 'M');
      const size = (rawSize.toLowerCase().includes('one') ? 'One Size' : rawSize.toUpperCase()) as 'S' | 'M' | 'L' | 'XL' | 'One Size';
      const qty = Math.max(1, parseInt(String(args.quantity || '1'), 10) || 1);

      const product = CATALOG.find(
        (p) =>
          p.id === sku ||
          p.name.toLowerCase().includes(sku.toLowerCase()) ||
          (p.title_en && p.title_en.toLowerCase().includes(sku.toLowerCase())) ||
          (p.title_ar && p.title_ar.includes(sku))
      );
      if (!product) {
        return {
          success: false,
          message: `Product with SKU "${sku}" was not found in the Aislexa catalog.`,
        };
      }

      if (product.stock < qty) {
        return {
          success: false,
          message: `Requested quantity (${qty}) exceeds available stock (${product.stock}) for "${product.name}".`,
        };
      }

      // Trigger React UI cart update
      this.storeCallbacks?.onAddToCart?.(product.id, size, qty);

      return {
        success: true,
        message: `Added ${qty}x "${product.name}" (Size: ${size}, $${product.price} each) to your cart. Total: $${product.price * qty}.`,
        data: {
          sku: product.id,
          name: product.name,
          size,
          quantity: qty,
          price: product.price,
          subtotal: product.price * qty,
        },
      };
    };

    this.registerAction({
      name: 'add_item_to_cart',
      description: 'Adds an apparel or home item in a specified size and quantity to the live Aislexa shopping cart after mandatory user confirmation.',
      effect: 'write',
      parameters: {
        type: 'object',
        properties: {
          sku: { type: 'string', description: 'Product identifier SKU (e.g. overshirt-01, blazer-02, sneakers-07)' },
          size: { type: 'string', enum: ['S', 'M', 'L', 'XL'], description: 'Selected garment or item size' },
          quantity: { type: 'string', description: 'Quantity of items to add' },
        },
        required: ['sku', 'size'],
      },
      handler: addToCartHandler,
    });

    // Alias for backwards compatibility
    this.registerAction({
      name: 'add_to_cart',
      description: 'Alias for add_item_to_cart.',
      effect: 'write',
      parameters: {
        type: 'object',
        properties: {
          sku: { type: 'string', description: 'Product identifier SKU' },
          size: { type: 'string', enum: ['S', 'M', 'L', 'XL'] },
          quantity: { type: 'string' },
        },
        required: ['sku', 'size'],
      },
      handler: addToCartHandler,
    });

    // 2. search_and_filter_catalog (Read action - dynamically filters storefront)
    this.registerAction({
      name: 'search_and_filter_catalog',
      description: 'Filters the visible storefront product grid by search query keyword, retail category, max price, or sort order.',
      effect: 'read',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search term or keyword (e.g. jacket, linen, shoes, blanket)' },
          category: {
            type: 'string',
            enum: ['All', "Men's Apparel", "Women's Apparel", 'Footwear', 'Accessories', 'Home Essentials'],
            description: 'Department category to filter by',
          },
          max_price: { type: 'number', description: 'Maximum price filter in USD' },
          sort_by: {
            type: 'string',
            enum: ['featured', 'price-asc', 'price-desc', 'rating'],
            description: 'Sorting criteria',
          },
        },
      },
      handler: async (args: Record<string, unknown>) => {
        const query = args.query ? String(args.query).trim() : undefined;
        const category = args.category ? (String(args.category) as ProductCategory) : undefined;
        const maxPrice = args.max_price !== undefined ? Number(args.max_price) : undefined;
        const sortBy = args.sort_by as 'featured' | 'price-asc' | 'price-desc' | 'rating' | undefined;

        // Trigger live UI filter update so user sees storefront update!
        this.storeCallbacks?.onFilterCatalog?.({
          query,
          category,
          maxPrice,
          sortBy,
        });

        // Compute matching products across BOTH English and Arabic columns
        const norm = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").trim();
        let matched = [...CATALOG];
        if (query) {
          const q = norm(query);
          matched = matched.filter(
            (p) =>
              norm(p.name).includes(q) ||
              (p.title_en && norm(p.title_en).includes(q)) ||
              (p.title_ar && norm(p.title_ar).includes(q)) ||
              norm(p.description).includes(q) ||
              (p.description_en && norm(p.description_en).includes(q)) ||
              (p.description_ar && norm(p.description_ar).includes(q)) ||
              norm(p.category).includes(q) ||
              (p.category_en && norm(p.category_en).includes(q)) ||
              (p.category_ar && norm(p.category_ar).includes(q)) ||
              norm(p.department).includes(q) ||
              norm(p.specs).includes(q)
          );
        }
        if (category && category !== 'All' && (category as string) !== 'All Departments') {
          matched = matched.filter((p) => p.category === category || p.department === category);
        }
        if (maxPrice !== undefined && !isNaN(maxPrice)) {
          matched = matched.filter((p) => p.price <= maxPrice);
        }

        return {
          success: true,
          message: `Found ${matched.length} product(s) matching search criteria and updated the live storefront view.`,
          data: {
            count: matched.length,
            applied_filters: { query, category, maxPrice, sortBy },
            products: matched.map((p) => ({
              id: p.id,
              name: p.name,
              category: p.category,
              price: p.price,
              rating: p.rating,
              stock: p.stock,
              sizes: p.sizes,
            })),
          },
        };
      },
    });

    // 3. customer_support_lookup (Read action - returns policies, warranty, sizing)
    const supportHandler = async (args: Record<string, unknown>) => {
      const topic = String(args.topic || args.inquiry || 'returns').toLowerCase();

      const policies: Record<string, string> = {
        returns: 'Aislexa offers a 30-day no-questions-asked return policy on all unworn items with original tags. Returns can be dropped off at any partner depot with free prepaid QR labels.',
        warranty: 'All electronics, footwear, and apparel carry our Aislexa 1-Year Quality Assurance Guarantee covering manufacturing defects and stitching integrity.',
        shipping: 'Free standard ground shipping on orders over $35 (3-5 business days). Express air delivery (1-2 business days) is calculated dynamically via our ShipVex Logistics Peer network.',
        care: 'All natural fibers (linen, organic cotton, merino wool) include tailored care tags. Merino wool should be cold-washed with wool detergent; linen is pre-washed and tumble-dry low.',
        sizing: 'Our garments follow standard North American sizing. For an oversized fit or layering over knitwear, we suggest selecting one size up.',
      };

      let matchedKey = 'returns';
      if (topic.includes('warrant') || topic.includes('guarantee')) matchedKey = 'warranty';
      else if (topic.includes('ship') || topic.includes('deliver') || topic.includes('transit')) matchedKey = 'shipping';
      else if (topic.includes('wash') || topic.includes('care') || topic.includes('fabric')) matchedKey = 'care';
      else if (topic.includes('size') || topic.includes('fit') || topic.includes('measure')) matchedKey = 'sizing';

      const policyText = policies[matchedKey];
      return {
        success: true,
        message: `Aislexa verified policy for "${matchedKey}": ${policyText}`,
        data: { topic: matchedKey, policy_text: policyText },
      };
    };

    this.registerAction({
      name: 'customer_support_lookup',
      description: 'Queries verified Aislexa customer care policies on returns, warranties, size guidance, shipping rules, and product care.',
      effect: 'read',
      parameters: {
        type: 'object',
        properties: {
          topic: { type: 'string', enum: ['returns', 'warranty', 'shipping', 'care', 'sizing'], description: 'Support topic' },
          inquiry: { type: 'string', description: 'Full customer inquiry text' },
        },
      },
      handler: supportHandler,
    });

    // Backwards-compatible aliases
    this.registerAction({
      name: 'answer_store_policy',
      description: 'Alias for customer_support_lookup.',
      effect: 'read',
      parameters: {
        type: 'object',
        properties: {
          topic: { type: 'string', description: 'Policy topic' },
        },
      },
      handler: supportHandler,
    });

    this.registerAction({
      name: 'check_inventory_and_sizing',
      description: 'Queries live stock counts, fabric specifications, and size fitting guidance for products.',
      effect: 'read',
      parameters: {
        type: 'object',
        properties: {
          sku: { type: 'string', description: 'Product identifier or keywords' },
        },
        required: ['sku'],
      },
      handler: async (args: Record<string, unknown>) => {
        const query = String(args.sku || '').toLowerCase();
        const product = CATALOG.find((p) => p.id === query || p.name.toLowerCase().includes(query));

        if (!product) {
          return {
            success: false,
            message: `No product matching "${query}" was found in inventory.`,
          };
        }

        return {
          success: true,
          message: `Retrieved inventory and sizing specifications for "${product.name}".`,
          data: {
            id: product.id,
            name: product.name,
            price: product.price,
            stock: product.stock,
            available_sizes: product.sizes,
            colors: product.colors,
            specs: product.specs,
            care: product.care,
            fit_recommendation: 'True to size. For an oversized aesthetic, consider sizing up one size.',
          },
        };
      },
    });

    // 4. place_order (Write action - completes order with user confirmation)
    this.registerAction({
      name: 'place_order',
      description: 'Places and finalizes the customer order with the chosen ShipVex shipping tier and generates a tracking number after mandatory user confirmation.',
      effect: 'write',
      parameters: {
        type: 'object',
        properties: {
          shipping_tier: { type: 'string', enum: ['standard', 'express', 'sameday'], description: 'Chosen shipping tier' },
          destination_city: { type: 'string', description: 'Destination city name (e.g. Austin, TX)' },
        },
      },
      handler: async (args: Record<string, unknown>) => {
        if (this.storeCallbacks?.isAuthenticated && !this.storeCallbacks.isAuthenticated()) {
          return {
            success: false,
            message: '🔒 Sign-in required: You are currently browsing in Browse-Only Mode. Please sign in or create an account in Aislexa before placing an order.',
          };
        }

        const tier = (args.shipping_tier as 'standard' | 'express' | 'sameday') || 'standard';
        const city = String(args.destination_city || 'New York, NY 10118');
        const orderId = `ALX-2026-${Math.floor(1000 + Math.random() * 9000)}`;
        const trackingNum = `SVX-${Math.floor(10000 + Math.random() * 90000)}-RYD`;

        this.storeCallbacks?.onPlaceOrder?.({
          orderId,
          trackingNumber: trackingNum,
          shippingTier: tier,
          destinationCity: city,
        });

        return {
          success: true,
          message: `Order ${orderId} placed successfully! Dispatched to ShipVex Logistics with tracking ID ${trackingNum}.`,
          data: {
            order_id: orderId,
            tracking_number: trackingNum,
            carrier: 'ShipVex Logistics',
            destination_city: city,
          },
        };
      },
    });

    // 5. track_order_status (Read action - queries package status and live checkpoints)
    this.registerAction({
      name: 'track_order_status',
      description: 'Queries live shipment checkpoints and delivery progress for an Aislexa Order ID (ALX-...) or ShipVex Tracking ID (SVX-...).',
      effect: 'read',
      parameters: {
        type: 'object',
        properties: {
          tracking_id: { type: 'string', description: 'Order ID (ALX-...) or ShipVex Tracking Number (SVX-...)' },
        },
        required: ['tracking_id'],
      },
      handler: async (args: Record<string, unknown>) => {
        const id = String(args.tracking_id || args.order_id || 'ALX-2026-8841').trim().toUpperCase();
        this.storeCallbacks?.onTrackOrder?.(id);

        return {
          success: true,
          message: `Retrieved live tracking telemetry for ${id}. Package is In Transit via ShipVex Smart Freight with active GPS coordinates.`,
          data: {
            tracking_id: id,
            status: 'In Transit',
            carrier: 'ShipVex Air Express (DHL Partner)',
            current_milestone: 'In Transit — Regional Sorting Hub',
            eta: 'Tomorrow by 2:00 PM',
          },
        };
      },
    });
  }
}
