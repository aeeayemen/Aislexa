# AnasMart Superstore — Modern Retail & Agentic Copilot
### Cognizant Open Agentic Web Challenge · Primary Caller Storefront (MVP Profile 0.3)

[![Spec: Worldwide Agentic Web MVP 0.3](https://img.shields.io/badge/Spec-Worldwide%20Agentic%20Web%20MVP%200.3-0D9488?style=for-the-badge)](/agents/agent-manifest.json)
[![Neuro SAN Compatible](https://img.shields.io/badge/Architecture-Neuro%20SAN%20HOCON-1E3A8A?style=for-the-badge)](/agents/anasmart_store.network.json)
[![Walmart Inspired Retail UX](https://img.shields.io/badge/UX-Walmart%20Inspired%20Retail-F59E0B?style=for-the-badge)](#storefront-architecture)
[![Zero Secret Leakage](https://img.shields.io/badge/Security-Zero%20Secret%20Leakage-10B981?style=for-the-badge)](#security--isolation-model)
[![CORS Enabled](https://img.shields.io/badge/CORS-Access--Control--Allow--Origin%3A%20*-teal?style=for-the-badge)](/agents/agent-manifest.json)

---

## 🌟 Executive Overview
**AnasMart Superstore** is a full-featured, consumer-facing **modern retail storefront** (inspired by Walmart.com's clean retail architecture) supercharged by an embedded **Worldwide Agentic Web (MVP Profile 0.3)** multi-agent assistant.

Instead of looking like a developer console or raw chatbot, **80% of the visual focus is a genuine, rich retail superstore** with department selectors, a live product search bar, promotional rollback banners, and an interactive 12-item catalog across apparel, footwear, and home essentials.

The embedded **AnasMart Copilot** acts as an integrated shopping and support assistant:
1. **Directly drives storefront state:** Calls `search_and_filter_catalog` to filter products in real-time right in front of the shopper.
2. **Guards user mutations:** Executes `add_item_to_cart` via mandatory user confirmation cards before touching cart state.
3. **Resolves customer policies:** Answers 30-day return window, 1-year quality warranty, and fabric care via `customer_support_agent`.
4. **Coordinates with external peer sites:** Obtains explicit user origin consent and locally executes external peer networks (e.g., **SwiftRoute Shipping Peer**) to calculate live multi-carrier freight quotes without ever leaking `BYOK` keys or private `sly_data`.

---

## 🛒 Storefront Architecture

### 1. Walmart-Inspired Retail UI
- **Top Retail Navigation Bar:**
  - AnasMart branding with vibrant spark badge.
  - Department dropdown (`All`, `Men's Apparel`, `Women's Apparel`, `Footwear`, `Accessories`, `Home Essentials`).
  - Live **Product Search Bar** (syncs with user typing and AI filtering).
  - **Copilot Toggle Button** with pulsing agent status badge.
  - **MVP 0.3 Spec & BYOK Inspector Button** (accessible via clean modal).
  - **Shopping Cart Button** with live count and subtotal preview.
- **Hero & Deals Strip:**
  - Rollback banner with free 2-day delivery guarantees.
  - Quick AI shopping action shortcut cards.
  - Category filter pills.
- **Interactive Product Catalog (12 Rich Items):**
  - High-res imagery with hover zoom.
  - Rollback discount badges, ratings, and review counts.
  - Size selectors (`S`, `M`, `L`, `XL`).
  - "Add to Cart" and "Ask Copilot" buttons.
- **Slide-Over Shopping Cart Drawer:**
  - Quantity controls, free shipping meter ($35 threshold), subtotal, dynamic peer shipping quote trigger, and simulated checkout receipt.

---

## 🤖 Multi-Agent Network: `anasmart_store`

| Agent ID | Role | Key Capabilities & Boundary |
| :--- | :--- | :--- |
| **`shopping_concierge`** | Front Man & Store Director | Understands natural shopping requests, calls `search_and_filter_catalog`, triggers `add_item_to_cart`, delegates support to `customer_support_agent`, and delegates shipping to `shipping_estimator`. |
| **`customer_support_agent`** | Retail Customer Care | Answers queries on 30-day return policy, 1-year replacement warranty, sizing, and care specs. |
| **`shipping_estimator`** (Remote Peer) | External Carrier Logistics | Fetched dynamically from **SwiftRoute Shipping Peer** (`http://localhost:5174/agents/shipping_estimator`), consented by user, and executed locally in-browser. |

---

## 🔒 Security & Isolation Model

1. **Mandatory Write Confirmation**:
   - `add_item_to_cart` has `effect: "write"`. The runtime intercepts execution and prompts the shopper with a security confirmation modal displaying item SKU, size, price, and target cart destination before mutating state.
2. **Third-Party Origin Consent**:
   - When delegating to external peer sites (such as `SwiftRoute Shipping Peer`), the runtime halts and presents a consent modal disclosing destination origin, permissions, and risk level.
3. **Deny-by-Default Sly_Data Sanitizer**:
   - Strictly blocks credit card numbers, CVVs, passwords, authentication tokens, and user cookies. Only non-sensitive parameters (`destination_city`, `package_weight_kg`, `order_subtotal`) are permitted across peer boundaries.
4. **Origin-Scoped BYOK Isolation**:
   - BYOK API keys are stored solely in origin-isolated browser `localStorage` and sent directly in transport headers to OpenAI-compatible routers. Never shared with peer networks.

---

## 🚀 Running AnasMart & SwiftRoute Peer Concurrently

```bash
# 1. Start Primary Storefront (Port 5173)
cd "D:\من اعمالي للنشر\hackthonWEbagent"
npm run dev

# 2. Start SwiftRoute Logistics Peer (Port 5174)
cd "D:\من اعمالي للنشر\sitecallagenthikthon"
npm run dev
```

1. Open **[http://localhost:5173](http://localhost:5173)** in your browser.
2. Browse products, click categories, or ask the **AnasMart Copilot**:
   - *"Find me a breathable linen overshirt in size M under $50 and add it to my cart."*
3. Watch the confirmation modal prompt you, confirm, and see your cart update!
4. Ask Copilot:
   - *"Calculate express shipping to Austin, TX via the logistics peer network."*
5. Approve the **Third-Party Origin Consent Modal** and watch `SwiftRoute Shipping Peer` execute locally in your browser!
