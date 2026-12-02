import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { CatalogGrid } from './components/CatalogGrid';
import { CopilotDrawer } from './components/CopilotDrawer';
import { CartDrawer } from './components/CartDrawer';
import { MyOrdersDrawer } from './components/MyOrdersDrawer';
import { AuthModal } from './components/AuthModal';
import { AgenticInspectorModal } from './components/AgenticInspectorModal';
import { OriginConsentModal } from './components/OriginConsentModal';
import { WriteActionConfirmationModal } from './components/WriteActionConfirmationModal';
import type {
  InferenceMode,
  BYOKConfig,
  ChatMessage,
  ExecutionHop,
  TraceEvent,
  ExecutionBudget,
  ConsentRequest,
  ConsentDecision,
  ActionConfirmationRequest,
  ConsentRecord,
  CartItem,
  AislexaOrder,
  CustomerUser,
} from './types/agentWeb';
import {
  getCurrentUser,
  getOrdersForUser,
  saveOrdersForUser,
  addOrderForUser,
  updateOrderWithLiveTracking,
  createInitialDemoOrders,
} from './utils/authStorage';
import { ShipvexSyncService } from './lib/shipvexSync';
import { getSupabaseClient, isSupabaseConfigured } from './lib/supabase';
import { SupabaseService } from './lib/supabaseService';
import { BYOKManager } from './inference/byokManager';
import { AgentWebRuntime } from './runtime/orchestrator';
import { CATALOG } from './data/catalog';
import type { Product, ProductCategory } from './data/catalog';
import { useLanguage } from './context/LanguageContext';
import { TourGuide, TOUR_STORAGE_KEY } from './components/TourGuide';
import { AISLEXA_TOUR_STEPS } from './data/tourSteps';

export const App: React.FC = () => {
  const { t } = useLanguage();
  // Retail Filtering & Storefront State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('All Departments');
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured');

  // Customer Authentication & Account State (Namespaced & Persistent, null when signed out)
  const [currentUser, setCurrentUser] = useState<CustomerUser | null>(() => getCurrentUser());
  const currentUserRef = useRef<CustomerUser | null>(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Live Database Products State (Fetched directly from Supabase 'products' table)
  const [products, setProducts] = useState<Product[]>(CATALOG);
  const [productsSource, setProductsSource] = useState<'database' | 'local'>('local');

  // Load live catalog products from Supabase database
  useEffect(() => {
    async function loadDatabaseProducts() {
      if (isSupabaseConfigured()) {
        try {
          const dbProducts = await SupabaseService.fetchProducts();
          if (dbProducts && dbProducts.length > 0) {
            setProducts(dbProducts);
            setProductsSource('database');
          } else {
            // Attempt auto-seed if table is ready
            await SupabaseService.seedProductsToSupabase(CATALOG);
            const recheck = await SupabaseService.fetchProducts();
            if (recheck && recheck.length > 0) {
              setProducts(recheck);
              setProductsSource('database');
            }
          }
        } catch (e) {
          console.warn('Could not load products from Supabase:', e);
        }
      }
    }
    loadDatabaseProducts();
  }, []);

  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [authPromptNotice, setAuthPromptNotice] = useState<string | null>(null);

  // Assistant & Cart Panel Visibility
  const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState<boolean>(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(false);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TOUR_STORAGE_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  // Orders History State (Loaded from localStorage per user ID, empty when signed out)
  const [orders, setOrders] = useState<AislexaOrder[]>(() => {
    const user = getCurrentUser();
    return user ? getOrdersForUser(user.id) : [];
  });

  // Runtime Inference & Multi-Agent State
  const [mode, setMode] = useState<InferenceMode>('demo');
  const [byokConfig, setByokConfig] = useState<BYOKConfig>(BYOKManager.loadConfig());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);

  // Live Shopping Cart State (Empty in Browse-Only Mode, populated when signed in)
  const [cart, setCart] = useState<CartItem[]>(() => {
    const user = getCurrentUser();
    if (user && user.isDemo) {
      return [
        {
          id: 'cart-init-1',
          product: CATALOG[0], // George Men's Linen Overshirt
          size: 'M',
          quantity: 1,
          addedAt: new Date().toISOString(),
        },
      ];
    }
    return [];
  });

  // Observability & Security Telemetry
  const [hops, setHops] = useState<ExecutionHop[]>([]);
  const [traces, setTraces] = useState<TraceEvent[]>([]);
  const [budget, setBudget] = useState<ExecutionBudget>({
    maxHops: 5,
    usedHops: 0,
    maxInvocations: 12,
    usedInvocations: 0,
    timeoutMs: 30000,
    elapsedMs: 0,
  });
  const [consentAudit, setConsentAudit] = useState<ConsentRecord[]>([]);

  // Security Interaction Requests
  const [consentRequest, setConsentRequest] = useState<ConsentRequest | null>(null);
  const [actionConfirmRequest, setActionConfirmRequest] = useState<ActionConfirmationRequest | null>(null);

  // Runtime instance reference
  const runtimeRef = useRef<AgentWebRuntime | null>(null);

  useEffect(() => {
    // Initialize AgentWebRuntime with strict security hooks and live storefront callbacks
    const runtime = new AgentWebRuntime({
      isAuthenticated: () => Boolean(currentUserRef.current),
      onTraceEvent: (event) => setTraces((prev) => [event, ...prev]),
      onHopUpdate: (newHops) => setHops([...newHops]),
      onActiveNodeChange: (nodeId) => setActiveNodeId(nodeId),
      onBudgetUpdate: (newBudget) => setBudget(newBudget),
      onAddToCart: (sku, size, qty) => {
        if (!currentUserRef.current) {
          setAuthPromptNotice('Please sign in or create an account to add items to your cart.');
          setIsAuthOpen(true);
          return;
        }

        const prod = products.find((p) => p.id === sku || p.name.toLowerCase().includes(sku.toLowerCase())) || CATALOG.find((p) => p.id === sku || p.name.toLowerCase().includes(sku.toLowerCase()));
        if (prod) {
          setCart((prev) => {
            const existingIndex = prev.findIndex((item) => item.product.id === prod.id && item.size === size);
            if (existingIndex >= 0) {
              const updated = [...prev];
              updated[existingIndex] = {
                ...updated[existingIndex],
                quantity: updated[existingIndex].quantity + qty,
              };
              return updated;
            }
            return [
              ...prev,
              {
                id: 'cart-' + Math.random().toString(36).substring(2, 9),
                product: prod,
                size,
                quantity: qty,
                addedAt: new Date().toISOString(),
              },
            ];
          });
        }
      },
      onFilterCatalog: (filter) => {
        // AI Action: Updates visible storefront product catalog in real time!
        if (filter.query !== undefined) setSearchQuery(filter.query);
        if (filter.category !== undefined) setSelectedCategory(filter.category);
        if (filter.maxPrice !== undefined) setMaxPrice(filter.maxPrice);
        if (filter.sortBy !== undefined) setSortBy(filter.sortBy);
      },
      onTrackOrder: () => {
        if (!currentUserRef.current) {
          setAuthPromptNotice('Please sign in or create an account to view and track your orders.');
          setIsAuthOpen(true);
          return;
        }
        setIsOrdersOpen(true);
      },
      onPlaceOrder: (orderInfo) => {
        if (!currentUserRef.current) {
          setAuthPromptNotice('Please sign in or create an account to place orders.');
          setIsAuthOpen(true);
          return;
        }

        const user = currentUserRef.current;
        const tier = (orderInfo.shippingTier as 'standard' | 'express' | 'sameday') || 'standard';
        const city = String(orderInfo.destinationCity || user.address?.city || 'New York, NY 10118');
        const orderId = String(orderInfo.orderId || `ALX-2026-${Math.floor(1000 + Math.random() * 9000)}`);
        const trackingNum = String(orderInfo.trackingNumber || `SVX-${Math.floor(10000 + Math.random() * 90000)}-RYD`);

        setCart((currentCart) => {
          if (currentCart.length === 0) return currentCart;
          const subtotal = currentCart.reduce((sum, it) => sum + it.product.price * it.quantity, 0);
          const shippingCost = tier === 'express' ? 14.5 : tier === 'sameday' ? 24.0 : subtotal >= 100 ? 0.0 : 8.5;
          const newOrder: AislexaOrder = {
            id: orderId,
            userId: user.id,
            timestamp: 'Just now',
            items: [...currentCart],
            subtotal,
            shippingTier: {
              id: tier,
              name: tier === 'express' ? 'Priority Air Express' : tier === 'sameday' ? 'Same-Day Priority' : 'Standard Ground',
              price: shippingCost,
              sla: tier === 'express' ? '1–2 Business Days' : tier === 'sameday' ? 'Today by 7:00 PM' : '3–5 Business Days',
              carrier: 'ShipVex Smart Freight',
              isFree: shippingCost === 0,
            },
            shippingCost,
            total: subtotal + shippingCost,
            destinationCity: city,
            shippingAddress: user.address,
            trackingNumber: trackingNum,
            status: 'In Transit',
            currentStep: 2,
            carrierPartner: 'ShipVex Smart Freight',
            estimatedDelivery: tier === 'express' ? '1–2 Business Days' : '3–5 Business Days',
            lastCheckpoint: 'Carrier Handover — Dispatched with ShipVex',
            checkpoints: [
              { time: 'Just now', location: 'Aislexa Fulfillment Depot', description: 'Order Verified & Packed', completed: true, active: false },
              { time: 'Just now', location: 'Central Air Hub', description: 'Handed Over to ShipVex Courier', completed: true, active: true },
              { time: 'Scheduled', location: `${city} Regional Cargo Sort Hub`, description: 'In Transit — Processing', completed: false, active: false },
              { time: 'Scheduled', location: `${city} Local Delivery Van`, description: 'Out for Final Mile Delivery', completed: false, active: false },
              { time: 'Pending', location: city, description: `Final Delivery to ${user.name}`, completed: false, active: false },
            ],
            lastUpdated: new Date().toISOString(),
          };

          const updated = addOrderForUser(user.id, newOrder);
          setOrders(updated);

          // Sync AI-placed order to ShipVex & Aislexa Supabase DB
          ShipvexSyncService.registerShipmentWithShipVex(newOrder).then((res) => {
            if (!res.success) {
              console.error('AI order ShipVex sync failed:', res.error);
            }
          });
          if (isSupabaseConfigured() && user.id && !user.isDemo) {
            SupabaseService.saveOrder(newOrder).catch((err) =>
              console.warn('AI order Supabase save notice:', err)
            );
          }

          return [];
        });
      },
      onConsentRequest: (request: ConsentRequest) => {
        return new Promise<ConsentDecision>((resolve) => {
          setConsentRequest({
            ...request,
            resolve: (decision) => {
              setConsentRequest(null);
              try {
                request.resolve?.(decision);
              } catch {
                // ignore
              }
              resolve(decision);
              setConsentAudit(runtime.peerLoader.getConsentAuditTrail());
            },
          });
        });
      },
      onActionConfirmation: (request: ActionConfirmationRequest) => {
        return new Promise<boolean>((resolve) => {
          setActionConfirmRequest({
            ...request,
            resolve: (confirmed) => {
              setActionConfirmRequest(null);
              try {
                request.resolve?.(confirmed);
              } catch {
                // ignore
              }
              resolve(confirmed);
            },
          });
        });
      },
    });

    runtimeRef.current = runtime;
    runtime.initialize().catch((e) => {
      console.warn('Initial manifest preload notice:', e);
    });
  }, []);

  // Real-time synchronization with ShipVex Peer Logistics Portal
  useEffect(() => {
    const unsubscribe = ShipvexSyncService.subscribeToUpdates((update) => {
      if (!currentUserRef.current?.id) return;
      const uid = currentUserRef.current.id;
      const userOrders = getOrdersForUser(uid);
      const target = userOrders.find(
        (o) => o.trackingNumber === update.trackingNumber || o.trackingNumber.startsWith(update.trackingNumber)
      );
      if (target && target.currentStep !== update.step) {
        updateOrderWithLiveTracking(uid, target.id, {
          currentStep: update.step,
          status: update.step >= 5 ? 'Delivered' : update.step === 4 ? 'Out for Delivery' : 'In Transit',
          lastCheckpoint: update.statusText || 'Updated via ShipVex Peer Portal',
        });
        setOrders(getOrdersForUser(uid));
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time Supabase Auth & Cloud Data Synchronizer
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    // Check active session on initial mount
    client.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const profile = await SupabaseService.fetchProfile(session.user.id);
        const loggedUser: CustomerUser = {
          id: session.user.id,
          name: profile?.name || session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Valued Shopper',
          email: session.user.email || '',
          phone: profile?.phone || session.user.user_metadata?.phone || '+1 (415) 555-0138',
          address: profile?.address || {
            recipientName: profile?.name || session.user.email?.split('@')[0] || 'Customer',
            phone: profile?.phone || '',
            street: '742 Evergreen Terrace, Suite 200',
            city: 'Austin, TX',
            country: 'United States',
            isDefault: true,
          },
          createdAt: session.user.created_at,
        };

        setCurrentUser(loggedUser);

        // Sync remote orders from Supabase
        const remoteOrders = await SupabaseService.fetchOrders(session.user.id);
        if (remoteOrders && remoteOrders.length > 0) {
          setOrders(remoteOrders);
          saveOrdersForUser(session.user.id, remoteOrders);
        }

        // Sync remote cart from Supabase
        const remoteCart = await SupabaseService.fetchCart(session.user.id);
        if (remoteCart && remoteCart.length > 0) {
          setCart(remoteCart);
        }
      }
    });

    const { data: authListener } = client.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        const profile = await SupabaseService.fetchProfile(session.user.id);
        const loggedUser: CustomerUser = {
          id: session.user.id,
          name: profile?.name || session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Valued Shopper',
          email: session.user.email || '',
          phone: profile?.phone || session.user.user_metadata?.phone || '+1 (415) 555-0138',
          address: profile?.address || {
            recipientName: profile?.name || session.user.email?.split('@')[0] || 'Customer',
            phone: profile?.phone || '',
            street: '742 Evergreen Terrace, Suite 200',
            city: 'Austin, TX',
            country: 'United States',
            isDefault: true,
          },
          createdAt: session.user.created_at,
        };

        setCurrentUser(loggedUser);

        // Sync remote orders
        const remoteOrders = await SupabaseService.fetchOrders(session.user.id);
        if (remoteOrders && remoteOrders.length > 0) {
          setOrders(remoteOrders);
          saveOrdersForUser(session.user.id, remoteOrders);
        }

        // Sync remote cart
        const remoteCart = await SupabaseService.fetchCart(session.user.id);
        if (remoteCart && remoteCart.length > 0) {
          setCart(remoteCart);
        }
      } else {
        // Handle signOut
        if (_event === 'SIGNED_OUT') {
          setCurrentUser(null);
          setOrders([]);
          setCart([]);
        }
      }
    });

    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  // Sync cart changes with Supabase for logged-in accounts
  useEffect(() => {
    if (isSupabaseConfigured() && currentUser?.id && !currentUser.isDemo) {
      SupabaseService.syncCart(currentUser.id, cart).catch(() => {});
    }
  }, [cart, currentUser]);

  // Compute filtered & sorted product list
  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.title_en && p.title_en.toLowerCase().includes(q)) ||
          (p.title_ar && p.title_ar.toLowerCase().includes(q)) ||
          p.description.toLowerCase().includes(q) ||
          (p.description_en && p.description_en.toLowerCase().includes(q)) ||
          (p.description_ar && p.description_ar.toLowerCase().includes(q)) ||
          p.category.toLowerCase().includes(q) ||
          (p.category_en && p.category_en.toLowerCase().includes(q)) ||
          (p.category_ar && p.category_ar.toLowerCase().includes(q)) ||
          p.department.toLowerCase().includes(q) ||
          p.specs.toLowerCase().includes(q)
      );
    }

    if (selectedCategory !== 'All' && selectedCategory !== 'All Departments') {
      if (selectedCategory === 'Daily Deals') {
        result = result.filter((p) => p.isDailyDeal || p.badge === 'Rollback');
      } else {
        result = result.filter(
          (p) => p.category === selectedCategory || p.department === selectedCategory
        );
      }
    }

    if (maxPrice !== undefined && !isNaN(maxPrice)) {
      result = result.filter((p) => p.price <= maxPrice);
    }

    if (sortBy === 'price-asc') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'rating') {
      result.sort((a, b) => b.rating - a.rating);
    }

    return result;
  }, [products, searchQuery, selectedCategory, maxPrice, sortBy]);

  // Execute user message in agent runtime
  const handleSendMessage = async (text: string) => {
    if (!currentUserRef.current) {
      setAuthPromptNotice('Please sign in or create an account to chat with the Aislexa AI Shopping Assistant.');
      setIsAuthOpen(true);
      return;
    }

    if (!runtimeRef.current || isExecuting) return;

    const userMessage: ChatMessage = {
      id: 'msg-' + Date.now(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsExecuting(true);
    setIsCopilotOpen(true); // Open Copilot to display live reasoning

    try {
      let assistantMsgPlaceholder: ChatMessage = {
        id: 'msg-' + (Date.now() + 1),
        role: 'assistant',
        agentId: 'shopping_concierge',
        content: 'Aislexa Shopping Assistant analyzing your request...',
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsgPlaceholder]);

      const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

      await runtimeRef.current.executeTask(
        text,
        mode,
        byokConfig,
        (updatedMessage) => {
          assistantMsgPlaceholder = updatedMessage;
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = updatedMessage;
            return copy;
          });
        },
        { items: cart, subtotal: cartSubtotal }
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setMessages((prev) => [
        ...prev,
        {
          id: 'msg-err-' + Date.now(),
          role: 'assistant',
          agentId: 'system',
          content: `⚠️ **Runtime Exception:** ${msg}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsExecuting(false);
      setActiveNodeId(null);
    }
  };

  const handleConnectPeerUrl = (url: string) => {
    if (!currentUser) {
      setAuthPromptNotice('Please sign in or create an account to connect with logistics peer agents.');
      setIsAuthOpen(true);
      return;
    }
    setIsCopilotOpen(true);
    handleSendMessage(`Connect to peer logistics network at "${url}", verify origin consent, and calculate delivery options for my order.`);
  };

  // Direct user click on product "+ Add" button (works normally without chat!)
  const handleSelectProductToCart = (product: Product, size: 'S' | 'M' | 'L' | 'XL' | 'One Size') => {
    if (!currentUser) {
      setAuthPromptNotice('Please sign in or create an account to add items to your cart and manage orders.');
      setIsAuthOpen(true);
      return;
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.product.id === product.id && item.size === size);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + 1,
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: 'cart-' + Math.random().toString(36).substring(2, 9),
          product,
          size,
          quantity: 1,
          addedAt: new Date().toISOString(),
        },
      ];
    });
    setIsCartOpen(true);
  };

  const handleAskConciergeAboutProduct = (product: Product) => {
    if (!currentUser) {
      setAuthPromptNotice('Please sign in or create an account to consult the Aislexa AI Shopping Assistant.');
      setIsAuthOpen(true);
      return;
    }
    setIsCopilotOpen(true);
    handleSendMessage(`Tell me about the specs, sizing, care, and stock of "${product.name}".`);
  };

  const handleRemoveCartItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleUserChange = (newUser: CustomerUser | null) => {
    setCurrentUser(newUser);
    if (newUser) {
      setOrders(getOrdersForUser(newUser.id));
      if (isSupabaseConfigured()) {
        SupabaseService.fetchOrders(newUser.id).then((remoteOrders) => {
          if (remoteOrders && remoteOrders.length > 0) {
            setOrders(remoteOrders);
            saveOrdersForUser(newUser.id, remoteOrders);
          }
        });
        SupabaseService.fetchCart(newUser.id).then((remoteCart) => {
          if (remoteCart && remoteCart.length > 0) {
            setCart(remoteCart);
          }
        });
      }
    } else {
      setOrders([]);
      setCart([]);
    }
  };

  const handleOrderPlaced = async (
    newOrder: AislexaOrder
  ): Promise<{ syncedToShipVex: boolean; shipvexError?: string }> => {
    if (!currentUser) {
      setAuthPromptNotice('Please sign in or create an account to place orders.');
      setIsAuthOpen(true);
      return { syncedToShipVex: false, shipvexError: 'Authentication required' };
    }

    const updated = addOrderForUser(currentUser.id, newOrder);
    setOrders(updated);

    // Await registration with ShipVex carrier database & Aislexa Supabase orders table
    const shipvexResult = await ShipvexSyncService.registerShipmentWithShipVex(newOrder);
    if (!shipvexResult.success) {
      console.error('ShipVex registration failed:', shipvexResult.error);
    }

    if (isSupabaseConfigured() && currentUser?.id && !currentUser.isDemo) {
      try {
        await SupabaseService.saveOrder(newOrder);
      } catch (err) {
        console.warn('Supabase saveOrder sync notice:', err);
      }
    }

    return {
      syncedToShipVex: shipvexResult.success,
      shipvexError: shipvexResult.error,
    };
  };

  const handleRefreshOrderStatus = async (
    orderId: string
  ): Promise<{ changed: boolean; message: string; step?: number } | null> => {
    if (!currentUser) return null;
    const userOrders = getOrdersForUser(currentUser.id);
    const targetOrder = userOrders.find((o) => o.id === orderId);
    if (!targetOrder) return null;

    const stepNames: Record<number, string> = {
      1: 'Packed & Verified',
      2: 'Carrier Pickup',
      3: 'In Transit Hub',
      4: 'Out for Delivery',
      5: 'Delivered',
    };

    // Query REAL live tracking status from ShipVex database & peer network
    const live = await ShipvexSyncService.queryShipVexLiveStatus(targetOrder.trackingNumber, targetOrder);

    // If ShipVex status has NOT changed on the shipping site:
    if (!live.changed) {
      const currentStepName = stepNames[targetOrder.currentStep || 2] || targetOrder.status;
      return {
        changed: false,
        message: `Status is up to date: Step ${targetOrder.currentStep || 2} (${currentStepName}) on ShipVex`,
        step: targetOrder.currentStep || 2,
      };
    }

    // If ShipVex status HAS changed on the shipping site:
    const updateRes = updateOrderWithLiveTracking(currentUser.id, orderId, {
      currentStep: live.currentStep,
      status: live.status,
      lastCheckpoint: live.lastCheckpoint,
      estimatedDelivery: live.estimatedArrival,
      checkpoints: live.checkpoints,
    });

    if (updateRes) {
      setOrders(getOrdersForUser(currentUser.id));

      if (isSupabaseConfigured() && currentUser?.id) {
        SupabaseService.advanceOrderMilestone(
          orderId,
          live.currentStep,
          live.lastCheckpoint,
          targetOrder.destinationCity
        ).catch(() => {});
      }
    }

    const newStepName = stepNames[live.currentStep] || live.status;
    return {
      changed: true,
      message: `Updated from ShipVex: Status is now Step ${live.currentStep} (${newStepName})`,
      step: live.currentStep,
    };
  };

  const handleSeedOrders = async () => {
    if (!currentUser) {
      setAuthPromptNotice('Please sign in or create an account to load orders.');
      setIsAuthOpen(true);
      return;
    }

    if (isSupabaseConfigured() && currentUser?.id) {
      const seeded = await SupabaseService.seedSampleOrdersForUser(currentUser.id, currentUser);
      if (seeded && seeded.length > 0) {
        setOrders(seeded);
        saveOrdersForUser(currentUser.id, seeded);
        return;
      }
    }

    const localDemo = createInitialDemoOrders();
    saveOrdersForUser(currentUser.id, localDemo);
    setOrders(localDemo);
  };

  const handleClearOrders = () => {
    if (!currentUser) return;
    saveOrdersForUser(currentUser.id, []);
    setOrders([]);
  };

  const handleUpdateCartQuantity = (id: string, newQty: number) => {
    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity: newQty } : item))
    );
  };

  return (
    <div className="min-h-screen bg-[#F2F4F7] text-slate-800 flex flex-col font-sans selection:bg-[#0071DC] selection:text-white">
      {/* Top Retail Navigation Bar (Walmart.com Exact Visual Identity) */}
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        cart={cart}
        onOpenCart={() => {
          if (!currentUser) {
            setAuthPromptNotice('Please sign in or create an account to view and manage your cart.');
            setIsAuthOpen(true);
            return;
          }
          setIsCartOpen(true);
        }}
        ordersCount={orders.length}
        onOpenOrders={() => {
          if (!currentUser) {
            setAuthPromptNotice('Please sign in or create an account to view and track your orders.');
            setIsAuthOpen(true);
            return;
          }
          setIsOrdersOpen(true);
        }}
        currentUser={currentUser}
        onOpenAuth={() => {
          setAuthPromptNotice(null);
          setIsAuthOpen(true);
        }}
        isCopilotOpen={isCopilotOpen}
        onToggleCopilot={() => setIsCopilotOpen(!isCopilotOpen)}
        isExecuting={isExecuting}
        onOpenInspector={() => setIsInspectorOpen(true)}
        onStartTour={() => setIsTourOpen(true)}
        mode={mode}
        byokConfig={byokConfig}
      />

      {/* Main Consumer-Facing Storefront Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Promotional Hero & Deals Banner */}
        <HeroBanner
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
          isAuthenticated={Boolean(currentUser)}
          onAskCopilotQuickPrompt={(prompt) => {
            if (!currentUser) {
              setAuthPromptNotice('Please sign in or create an account to use AI Shopping actions.');
              setIsAuthOpen(true);
              return;
            }
            setIsCopilotOpen(true);
            handleSendMessage(prompt);
          }}
        />

        {/* Filterable Product Catalog Grid */}
        <CatalogGrid
          products={filteredProducts}
          totalAvailable={products.length}
          productsSource={productsSource}
          selectedCategory={selectedCategory}
          searchQuery={searchQuery}
          onClearSearch={() => setSearchQuery('')}
          maxPrice={maxPrice}
          onMaxPriceChange={setMaxPrice}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          isAuthenticated={Boolean(currentUser)}
          onSelectProductToCart={handleSelectProductToCart}
          onAskConciergeAboutProduct={handleAskConciergeAboutProduct}
          isExecuting={isExecuting}
        />
      </main>

      {/* Retail Storefront Footer (Walmart-Inspired Clean Styling) */}
      <footer className="bg-white border-t border-slate-200 mt-16 py-10 text-xs text-slate-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 mb-8 pb-8 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm mb-2">
              <i className="fa-solid fa-store text-[#0071DC]" />
              <span>{t.footerAboutTitle}</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed font-sans">
              {t.footerAboutDesc}
            </p>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 mb-2 uppercase text-[10px] tracking-wider">{t.footerSupportTitle}</h4>
            <ul className="space-y-1.5 text-slate-600">
              <li>{t.footerSupport1}</li>
              <li>{t.footerSupport2}</li>
              <li>{t.footerSupport3}</li>
              <li>{t.footerSupport4}</li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 mb-2 uppercase text-[10px] tracking-wider">{t.footerArchTitle}</h4>
            <ul className="space-y-1.5 text-slate-600 font-mono text-[11px]">
              <li>{t.footerArch1}</li>
              <li>{t.footerArch2}</li>
              <li>{t.footerArch3}</li>
              <li>{t.footerArch4}</li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 mb-2 uppercase text-[10px] tracking-wider">{t.footerPeerTitle}</h4>
            <p className="text-[11px] text-slate-500 mb-2">
              {t.footerPeerDesc}
            </p>
            <button
              onClick={() => handleConnectPeerUrl('https://shipvex-logistics-peer.onrender.com/agents/shipvex_shipping')}
              className="px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0071DC] text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <i className="fa-solid fa-truck-fast text-xs" />
              <span>{t.connectShipvex}</span>
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <p>© 2026 Aislexa Inc. · Worldwide Agentic Web MVP Profile 0.3 · Cognizant Open Agentic Web Challenge</p>
          <div className="flex gap-4">
            <button onClick={() => setIsInspectorOpen(true)} className="hover:text-[#0071DC] transition-colors font-semibold">
              Agent Spec & BYOK Inspector
            </button>
            <a href="/agents/agent-manifest.json" target="_blank" className="hover:text-[#0071DC] transition-colors font-mono">
              agent-manifest.json
            </a>
            <a href="/agents/aislexa_store.network.json" target="_blank" className="hover:text-[#0071DC] transition-colors font-mono">
              aislexa_store.network.json
            </a>
          </div>
        </div>
      </footer>

      {/* Interactive Onboarding Tour Guide */}
      <TourGuide
        isOpen={isTourOpen}
        steps={AISLEXA_TOUR_STEPS}
        onClose={() => setIsTourOpen(false)}
      />

      {/* Embedded Right-Hand AI Shopping Assistant Drawer */}
      <CopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        messages={messages}
        isExecuting={isExecuting}
        onSendMessage={handleSendMessage}
        onClearMessages={() => setMessages([])}
        activeNodeId={activeNodeId}
        mode={mode}
        currentUser={currentUser}
        onOpenAuth={() => {
          setAuthPromptNotice('Please sign in or create an account to chat with the Aislexa AI Shopping Assistant.');
          setIsAuthOpen(true);
        }}
      />

      {/* Slide-Over Shopping Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRequestShippingQuote={() => {
          setIsCartOpen(false);
          setIsCopilotOpen(true);
          handleSendMessage('Calculate exact delivery and rates via shipping partner agent for my current cart.');
        }}
        onOrderPlaced={handleOrderPlaced}
        onOpenOrders={() => {
          setIsCartOpen(false);
          setIsOrdersOpen(true);
        }}
        currentUser={currentUser}
        onOpenAuth={() => {
          setIsCartOpen(false);
          setAuthPromptNotice('Please sign in or create an account to select shipping tiers and complete your order.');
          setIsAuthOpen(true);
        }}
      />

      {/* Slide-Over My Orders Drawer */}
      <MyOrdersDrawer
        isOpen={isOrdersOpen}
        onClose={() => setIsOrdersOpen(false)}
        orders={orders}
        onClearOrders={handleClearOrders}
        onRefreshOrderStatus={handleRefreshOrderStatus}
        onSeedOrders={handleSeedOrders}
        currentUser={currentUser}
        onOpenAuth={() => {
          setIsOrdersOpen(false);
          setAuthPromptNotice('Please sign in or create an account to view and track your orders.');
          setIsAuthOpen(true);
        }}
        onTrackOnShipVex={(trackingNum) => {
          window.open(`https://shipvex-logistics-peer.onrender.com#tracking?id=${encodeURIComponent(trackingNum)}`, '_blank');
        }}
      />

      {/* Customer Account & Authentication Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => {
          setIsAuthOpen(false);
          setAuthPromptNotice(null);
        }}
        currentUser={currentUser}
        onUserChange={handleUserChange}
        onOpenOrders={() => setIsOrdersOpen(true)}
        initialNotice={authPromptNotice}
      />

      {/* Clean MVP 0.3 Developer & Judge Inspector Modal */}
      <AgenticInspectorModal
        isOpen={isInspectorOpen}
        onClose={() => setIsInspectorOpen(false)}
        mode={mode}
        onModeChange={setMode}
        byokConfig={byokConfig}
        onSaveBYOKConfig={setByokConfig}
        hops={hops}
        traces={traces}
        budget={budget}
        consentAudit={consentAudit}
        activeNodeId={activeNodeId}
      />

      {/* Interactive Security Modals */}
      <OriginConsentModal
        request={consentRequest}
        onDecision={(decision) => {
          if (consentRequest) {
            const res = consentRequest.resolve;
            setConsentRequest(null);
            res(decision);
          }
        }}
      />

      <WriteActionConfirmationModal
        request={actionConfirmRequest}
        onDecision={(confirmed) => {
          if (actionConfirmRequest) {
            const res = actionConfirmRequest.resolve;
            setActionConfirmRequest(null);
            res(confirmed);
          }
        }}
      />
    </div>
  );
};

export default App;
