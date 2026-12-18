import type { OpeningHours } from "@/types/restaurant";

import {
    currentSession,
    signInWithPassword,
    signOut,
    signUpWithPassword,
    supabaseRequest,
    SupabaseRequestError,
} from "@/services/supabaseClient";
import type { Category } from "@/types/category";
import type { Food } from "@/types/food";
import type { FoodOption, FoodOptionGroup } from "@/types/menu-options";

export type ApiError = { code: string; message: string; field?: string };
export type ApiResult<T> =
  | { data: T; error: null }
  | { data: null; error: ApiError };
export type Page<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total?: number;
  hasMore: boolean;
};
type Row = Record<string, any>;

function failure(error: unknown): ApiError {
  if (error instanceof SupabaseRequestError) {
    const code = error.code ?? `HTTP_${error.status}`;
    const messages: Record<string, string> = {
      "42501": "You do not have permission to do that.",
      "22023": "Some of the supplied information is invalid.",
      "23505": "A record with that value already exists.",
      "23503": "This record is still in use and cannot be deleted.",
      P0002: "The requested record was not found.",
    };
    if (code === "P0001" && error.message.toLowerCase().includes("complete your profile")) {
      return { code: "PROFILE_INCOMPLETE", message: "Complete your profile before placing an order." };
    }
    if (code === "invalid_credentials" || code === "invalid_grant") {
      return { code, message: "Email or password is incorrect." };
    }
    if (code === "weak_password") {
      return { code, message: "Choose a password with at least 8 characters, including a letter and a number." };
    }
    if (code === "user_already_exists" || code === "email_exists") {
      return { code, message: "If an account exists for this email, sign in or request a password reset." };
    }
    if (error.status === 429) {
      return { code: "RATE_LIMITED", message: "Too many attempts. Wait a little, then try again." };
    }
    return {
      code,
      message:
        messages[code] ??
        (error.status === 401
          ? "Please sign in again."
          : "The request could not be completed."),
    };
  }
  if (error && typeof error === "object" && "status" in error) {
    const authError = error as { status?: number; code?: string; message?: string };
    if (authError.code === "invalid_credentials" || authError.code === "invalid_grant")
      return { code: authError.code, message: "Email or password is incorrect." };
    if (authError.code === "weak_password")
      return { code: authError.code, message: "Choose a password with at least 8 characters, including a letter and a number." };
    if (authError.code === "user_already_exists" || authError.code === "email_exists")
      return { code: authError.code, message: "If an account exists for this email, sign in or request a password reset." };
    if (authError.status === 429)
      return { code: "RATE_LIMITED", message: "Too many attempts. Wait a little, then try again." };
    if (authError.message?.toLowerCase().includes("network"))
      return { code: "NETWORK_ERROR", message: "Check your internet connection and try again." };
  }
  if (error instanceof Error && error.message.includes("not configured"))
    return {
      code: "NOT_CONFIGURED",
      message: "Connect the app to Supabase in its environment settings.",
    };
  return {
    code: "REQUEST_FAILED",
    message: "The request could not be completed.",
  };
}

async function result<T>(work: () => Promise<T>): Promise<ApiResult<T>> {
  try {
    return { data: await work(), error: null };
  } catch (error) {
    return { data: null, error: failure(error) };
  }
}

const query = (
  values: Record<string, string | number | boolean | undefined>,
) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== undefined) params.set(key, String(value));
  return params.toString();
};

export type Profile = {
  id: string;
  email: string;
  name: string;
  surname: string;
  display_name: string;
  contact_number: string;
  address: string;
  role: "customer" | "admin";
};
export type Restaurant = {
  id: string;
  name: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  currency: string;
  timezone: string;
  is_open: boolean;
  opening_hours: OpeningHours;
  delivery_fee: number;
  logo_url?: string | null;
};
export type Order = {
  id: string;
  order_number: number;
  customer_id: string | null;
  customer_name: string;
  surname_snapshot: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  payment_status: string;
  total: number | string;
  subtotal: number | string;
  delivery_fee: number | string;
  currency: string;
  created_at: string;
  fulfillment_type: string;
  delivery_address: Record<string, string>;
  notes: string;
  order_items: Array<{
    id: string;
    item_name: string;
    quantity: number;
    unit_price: number | string;
    line_total: number | string;
    options_snapshot: Array<{ name: string; price: number | string }>;
    special_instructions: string;
  }>;
  order_status_history: Array<{
    id: number;
    previous_status: string | null;
    new_status: string;
    changed_at: string;
  }>;
};
export type AdminCategory = Category & { active: boolean; sortOrder: number };
export type MenuOption = Omit<FoodOption, "price"> & { price: number };
export type AdminFood = Food & { sortOrder: number };

async function getProfile(): Promise<Profile> {
  const session = await currentSession();
  if (!session)
    throw new SupabaseRequestError("Sign in required", 401, "42501");
  const rows = await supabaseRequest<Profile[]>(
    `/rest/v1/profiles?${query({ select: "id,email,name,surname,display_name,contact_number,address,role", id: `eq.${session.user.id}`, limit: 1 })}`,
  );
  if (!rows[0])
    throw new SupabaseRequestError("Profile not found", 404, "P0002");
  return rows[0];
}

async function requireAdmin(): Promise<Profile> {
  const profile = await getProfile();
  if (profile.role !== "admin")
    throw new SupabaseRequestError(
      "Administrator access required",
      403,
      "42501",
    );
  return profile;
}

const toFood = (row: Row): AdminFood => ({
  id: row.id,
  name: row.name,
  description: row.description ?? "",
  price: Number(row.price),
  categoryId: row.category_id ?? "",
  imageUrl: row.image_url ?? undefined,
  available: row.is_available,
  sortOrder: row.sort_order ?? 0,
});
const toCategory = (row: Row): AdminCategory => ({
  id: row.id,
  name: row.name,
  description: row.description ?? "",
  active: row.is_active,
  sortOrder: row.sort_order ?? 0,
});

export const api = {
  user: {
    signUp: (input: {
      email: string;
      password: string;
      name: string;
      surname: string;
      contact_number: string;
      address: string;
    }) =>
      result(() =>
        signUpWithPassword({
          email: input.email,
          password: input.password,
          metadata: {
            name: input.name,
            surname: input.surname,
            contact_number: input.contact_number,
            address: input.address,
          },
        }),
      ),
    signIn: (email: string, password: string) =>
      result(() => signInWithPassword(email, password)),
    signOut: () =>
      result(async () => {
        await signOut();
        return undefined;
      }),
    requestPasswordReset: (email: string) =>
      result(() =>
        supabaseRequest(
          "/auth/v1/recover",
          {
            method: "POST",
            body: JSON.stringify({ email: email.trim().toLowerCase() }),
          },
          { auth: false },
        ),
      ),
    updateCredentials: (input: { email?: string; password?: string }) =>
      result(() =>
        supabaseRequest("/auth/v1/user", {
          method: "PUT",
          body: JSON.stringify(input),
        }),
      ),
    getProfile: () => result(getProfile),
    updateProfile: (
      input: Pick<Profile, "name" | "surname" | "contact_number" | "address">,
    ) =>
      result(async () => {
        const profile = await getProfile();
        await supabaseRequest(
          `/rest/v1/profiles?id=eq.${encodeURIComponent(profile.id)}`,
          {
            method: "PATCH",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify(input),
          },
        );
      }),
    getRestaurant: () =>
      result(
        async () =>
          (
            await supabaseRequest<Restaurant[]>(
              `/rest/v1/restaurant_info?${query({ select: "*", limit: 1 })}`,
              {},
              { auth: false },
            )
          )[0] ?? null,
      ),
    getCategories: () =>
      result(async () =>
        (
          await supabaseRequest<Row[]>(
            `/rest/v1/categories?${query({ select: "id,name,description,sort_order,is_active", is_active: "eq.true", order: "sort_order.asc,name.asc" })}`,
            {},
            { auth: false },
          )
        ).map(toCategory),
      ),
    getMenu: (categoryId?: string) =>
      result(async () => {
        const rows = await supabaseRequest<Row[]>(
          `/rest/v1/food_items?${query({ select: "id,name,description,price,category_id,image_url,is_available,sort_order", ...(categoryId ? { category_id: `eq.${categoryId}` } : {}), order: "sort_order.asc,name.asc" })}`,
          {},
          { auth: false },
        );
        return rows.map(toFood);
      }),
    getFoodOptions: (foodId: string) =>
      result(async () => {
        const groups = await supabaseRequest<
          Array<Omit<FoodOptionGroup, "options">>
        >(
          `/rest/v1/food_option_groups?${query({ select: "id,food_item_id,name,min_select,max_select,required,sort_order", food_item_id: `eq.${foodId}`, order: "sort_order.asc" })}`,
          {},
          { auth: false },
        );
        if (!groups.length) return [];
        const options = await supabaseRequest<
          Array<FoodOption & { price: number | string }>
        >(
          `/rest/v1/food_options?${query({ select: "id,group_id,name,price,is_available,sort_order", group_id: `in.(${groups.map((group) => group.id).join(",")})`, is_available: "eq.true", order: "sort_order.asc" })}`,
          {},
          { auth: false },
        );
        return groups.map((group) => ({
          ...group,
          options: options
            .filter((option) => option.group_id === group.id)
            .map((option) => ({ ...option, price: Number(option.price) })),
        }));
      }),
    getAllFoodOptions: () =>
      result(async () => {
        const groups = await supabaseRequest<
          Array<Omit<FoodOptionGroup, "options">>
        >(
          `/rest/v1/food_option_groups?${query({ select: "*", order: "sort_order.asc" })}`,
          {},
          { auth: false },
        );
        if (!groups.length) return [];
        const options = await supabaseRequest<
          Array<FoodOption & { price: number | string }>
        >(
          `/rest/v1/food_options?${query({ select: "*", order: "sort_order.asc" })}`,
          {},
          { auth: false },
        );
        return groups.map((group) => ({
          ...group,
          options: options
            .filter((option) => option.group_id === group.id)
            .map((option) => ({ ...option, price: Number(option.price) })),
        }));
      }),
    placeOrder: (input: {
      items: Array<{
        food_item_id: string;
        quantity: number;
        options: string[];
        special_instructions?: string;
      }>;
      idempotencyKey: string;
      fulfillmentType: "pickup" | "delivery";
      deliveryAddress: Record<string, string>;
      notes: string;
    }) =>
      result(() =>
        supabaseRequest<{
          order_id: string;
          order_number: number;
          subtotal: number;
          delivery_fee: number;
          total: number;
          currency: string;
          duplicate: boolean;
        }>("/rest/v1/rpc/place_order", {
          method: "POST",
          body: JSON.stringify({
            p_items: input.items,
            p_idempotency_key: input.idempotencyKey,
            p_fulfillment_type: input.fulfillmentType,
            p_delivery_address: input.deliveryAddress,
            p_notes: input.notes,
          }),
        }),
      ),
    getOrders: () =>
      result(async () => {
        const profile = await getProfile();
        return supabaseRequest<Order[]>(
          `/rest/v1/orders?${query({ select: "*,order_items(*)", customer_id: `eq.${profile.id}`, order: "created_at.desc" })}`,
        );
      }),
    getOrder: (id: string) =>
      result(async () => {
        const profile = await getProfile();
        const rows = await supabaseRequest<Order[]>(
          `/rest/v1/orders?${query({ select: "*,order_items(*)", id: `eq.${id}`, customer_id: `eq.${profile.id}`, limit: 1 })}`,
        );
        return rows[0] ?? null;
      }),
    cancelOrder: (id: string) =>
      result(() =>
        supabaseRequest("/rest/v1/rpc/cancel_my_order", {
          method: "POST",
          body: JSON.stringify({ p_order_id: id }),
        }),
      ),
    initializePayment: (
      orderId: string,
      paymentMethodId?: string,
      idempotencyKey?: string,
    ) =>
      result(() =>
        supabaseRequest<{
          authorization_url: string;
          access_code: string;
          reference: string;
          amount: number;
          currency: string;
          status?: string;
        }>("/functions/v1/paystack-initialize", {
          method: "POST",
          body: JSON.stringify({
            order_id: orderId,
            ...(paymentMethodId ? { payment_method_id: paymentMethodId } : {}),
            ...(idempotencyKey ? { idempotency_key: idempotencyKey } : {}),
          }),
        }),
      ),
    verifyPayment: (reference: string) =>
      result(() =>
        supabaseRequest<{ reference: string; status: string }>(
          "/functions/v1/paystack-verify",
          { method: "POST", body: JSON.stringify({ reference }) },
        ),
      ),
    listCards: () =>
      result(async () => {
        const profile = await getProfile();
        return supabaseRequest<Row[]>(
          `/rest/v1/payment_methods?${query({ select: "id,brand,last4,expiry_month,expiry_year,is_default,created_at", user_id: `eq.${profile.id}`, order: "created_at.desc" })}`,
        );
      }),
    setDefaultCard: (id: string) =>
      result(() =>
        supabaseRequest("/rest/v1/rpc/set_default_payment_method", {
          method: "POST",
          body: JSON.stringify({ p_payment_method_id: id }),
        }),
      ),
    deleteCard: (id: string) =>
      result(() =>
        supabaseRequest(
          `/rest/v1/payment_methods?id=eq.${encodeURIComponent(id)}`,
          { method: "DELETE" },
        ),
      ),
    addCard: (reference: string, setDefault = false) =>
      result(() =>
        supabaseRequest("/functions/v1/paystack-add-card", {
          method: "POST",
          body: JSON.stringify({ reference, set_default: setDefault }),
        }),
      ),
    deleteAccount: () =>
      result(async () => {
        const deleted = await supabaseRequest(
          "/functions/v1/delete-my-account",
          { method: "POST" },
        );
        await signOut().catch(() => undefined);
        return deleted;
      }),
  },
  admin: {
    signIn: (email: string, password: string) =>
      result(async () => {
        await signInWithPassword(email, password);
        try {
          const profile = await getProfile();
          if (profile.role !== "admin")
            throw new SupabaseRequestError(
              "Administrator access required",
              403,
              "42501",
            );
          return profile;
        } catch (error) {
          await signOut();
          throw error;
        }
      }),
    verifyAccess: () => result(async () => (await requireAdmin()).id),
    getMenu: () =>
      result(async () => {
        await requireAdmin();
        return (
          await supabaseRequest<Row[]>(
            `/rest/v1/food_items?${query({ select: "*", order: "sort_order.asc,name.asc" })}`,
          )
        ).map(toFood);
      }),
    getFoodOptions: (foodId: string) =>
      result(async () => {
        await requireAdmin();
        const groups = await supabaseRequest<
          Array<Omit<FoodOptionGroup, "options">>
        >(
          `/rest/v1/food_option_groups?${query({ select: "*", food_item_id: `eq.${foodId}`, order: "sort_order.asc" })}`,
        );
        if (!groups.length) return [];
        const options = await supabaseRequest<
          Array<FoodOption & { price: number | string }>
        >(
          `/rest/v1/food_options?${query({ select: "*", group_id: `in.(${groups.map((group) => group.id).join(",")})`, order: "sort_order.asc" })}`,
        );
        return groups.map((group) => ({
          ...group,
          options: options
            .filter((option) => option.group_id === group.id)
            .map((option) => ({ ...option, price: Number(option.price) })),
        }));
      }),
    saveOptionGroup: (
      group: Partial<FoodOptionGroup> & { food_item_id: string; name: string },
    ) =>
      result(async () => {
        await requireAdmin();
        const row = {
          food_item_id: group.food_item_id,
          name: group.name.trim(),
          min_select: group.min_select ?? 0,
          max_select: group.max_select ?? 1,
          required: group.required ?? false,
          sort_order: group.sort_order ?? 0,
        };
        const path = group.id
          ? `/rest/v1/food_option_groups?id=eq.${encodeURIComponent(group.id)}`
          : "/rest/v1/food_option_groups";
        return supabaseRequest(path, {
          method: group.id ? "PATCH" : "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(row),
        });
      }),
    deleteOptionGroup: (id: string) =>
      result(async () => {
        await requireAdmin();
        await supabaseRequest(
          `/rest/v1/food_option_groups?id=eq.${encodeURIComponent(id)}`,
          { method: "DELETE" },
        );
      }),
    saveFoodOption: (
      option: Partial<MenuOption> & { group_id: string; name: string },
    ) =>
      result(async () => {
        await requireAdmin();
        const row = {
          group_id: option.group_id,
          name: option.name.trim(),
          price: option.price ?? 0,
          is_available: option.is_available ?? true,
          sort_order: option.sort_order ?? 0,
        };
        const path = option.id
          ? `/rest/v1/food_options?id=eq.${encodeURIComponent(option.id)}`
          : "/rest/v1/food_options";
        return supabaseRequest(path, {
          method: option.id ? "PATCH" : "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(row),
        });
      }),
    deleteFoodOption: (id: string) =>
      result(async () => {
        await requireAdmin();
        await supabaseRequest(
          `/rest/v1/food_options?id=eq.${encodeURIComponent(id)}`,
          { method: "DELETE" },
        );
      }),
    saveMenuItem: (item: Partial<Food> & { id?: string; sortOrder?: number }) =>
      result(async () => {
        await requireAdmin();
        const row = {
          name: item.name?.trim(),
          description: item.description?.trim() ?? "",
          price: item.price,
          category_id: item.categoryId || null,
          image_url: item.imageUrl ?? null,
          is_available: item.available ?? true,
          sort_order: item.sortOrder ?? 0,
        };
        const path = item.id
          ? `/rest/v1/food_items?id=eq.${encodeURIComponent(item.id)}`
          : "/rest/v1/food_items";
        const rows = await supabaseRequest<Row[]>(path, {
          method: item.id ? "PATCH" : "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(row),
        });
        return rows[0] ? toFood(rows[0]) : undefined;
      }),
    deleteMenuItem: (id: string) =>
      result(async () => {
        await requireAdmin();
        await supabaseRequest(
          `/rest/v1/food_items?id=eq.${encodeURIComponent(id)}`,
          { method: "DELETE" },
        );
      }),
    getCategories: () =>
      result(async () => {
        await requireAdmin();
        return (
          await supabaseRequest<Row[]>(
            `/rest/v1/categories?${query({ select: "*", order: "sort_order.asc,name.asc" })}`,
          )
        ).map(toCategory);
      }),
    saveCategory: (
      item: Partial<AdminCategory> & { name: string; id?: string },
    ) =>
      result(async () => {
        await requireAdmin();
        const row = {
          name: item.name.trim(),
          description: item.description?.trim() ?? "",
          is_active: item.active ?? true,
          sort_order: item.sortOrder ?? 0,
        };
        const path = item.id
          ? `/rest/v1/categories?id=eq.${encodeURIComponent(item.id)}`
          : "/rest/v1/categories";
        const rows = await supabaseRequest<Row[]>(path, {
          method: item.id ? "PATCH" : "POST",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(row),
        });
        return rows[0] ? toCategory(rows[0]) : undefined;
      }),
    deleteCategory: (id: string) =>
      result(async () => {
        await requireAdmin();
        return supabaseRequest("/rest/v1/rpc/admin_delete_category", {
          method: "POST",
          body: JSON.stringify({ p_category_id: id }),
        });
      }),
    getRestaurant: () =>
      result(async () => {
        await requireAdmin();
        return (
          (
            await supabaseRequest<Restaurant[]>(
              `/rest/v1/restaurant_info?${query({ select: "*", limit: 1 })}`,
            )
          )[0] ?? null
        );
      }),
    updateRestaurant: (restaurant: Partial<Restaurant>) =>
      result(async () => {
        await requireAdmin();
        const rows = await supabaseRequest<Restaurant[]>(
          `/rest/v1/restaurant_info?singleton=eq.true`,
          {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(restaurant),
          },
        );
        return rows[0] ?? null;
      }),
    listOrders: (
      options: {
        page?: number;
        pageSize?: number;
        status?: string;
        paymentStatus?: string;
        from?: string;
        to?: string;
        search?: string;
      } = {},
    ) =>
      result(async () => {
        await requireAdmin();
        const page = Math.max(1, options.page ?? 1);
        const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
        const search = options.search?.replace(/[^a-z0-9@+.# _-]/gi, "").trim();
        const params = query({
          select: "*,order_items(*),order_status_history(*)",
          order: "created_at.desc",
          limit: pageSize + 1,
          offset: (page - 1) * pageSize,
          ...(options.status ? { status: `eq.${options.status}` } : {}),
          ...(options.paymentStatus
            ? { payment_status: `eq.${options.paymentStatus}` }
            : {}),
          ...(options.from ? { created_at: `gte.${options.from}` } : {}),
          ...(options.to ? { and: `(created_at.lte.${options.to})` } : {}),
          ...(search
            ? {
                or: `(customer_name.ilike.*${search}*,customer_email.ilike.*${search}*,customer_phone.ilike.*${search}*${/^\d+$/.test(search) ? `,order_number.eq.${search}` : ""})`,
              }
            : {}),
        });
        const rows = await supabaseRequest<Order[]>(
          `/rest/v1/orders?${params}`,
        );
        return {
          items: rows.slice(0, pageSize),
          page,
          pageSize,
          hasMore: rows.length > pageSize,
        } satisfies Page<Order>;
      }),
    getOrder: (id: string) =>
      result(async () => {
        await requireAdmin();
        const rows = await supabaseRequest<Order[]>(
          `/rest/v1/orders?${query({ select: "*,order_items(*),order_status_history(*)", id: `eq.${id}`, limit: 1 })}`,
        );
        return rows[0] ?? null;
      }),
    updateOrderStatus: (orderId: string, status: string) =>
      result(async () => {
        await requireAdmin();
        return supabaseRequest("/rest/v1/rpc/admin_update_order_status", {
          method: "POST",
          body: JSON.stringify({ p_order_id: orderId, p_status: status }),
        });
      }),
    getAnalytics: async (days = 7) =>
      result(async () => {
        await requireAdmin();
        const [sales, orders, popular, categories, statuses, summaryRows] =
          await Promise.all([
            supabaseRequest<Array<{ sales_day: string; revenue: number }>>(
              "/rest/v1/rpc/admin_sales_per_day",
              { method: "POST", body: JSON.stringify({ p_days: days }) },
            ),
            supabaseRequest<Array<{ order_day: string; orders_count: number }>>(
              "/rest/v1/rpc/admin_orders_per_day",
              { method: "POST", body: JSON.stringify({ p_days: days }) },
            ),
            supabaseRequest<
              Array<{ item_name: string; quantity_sold: number }>
            >("/rest/v1/rpc/admin_best_selling_items", {
              method: "POST",
              body: JSON.stringify({ p_days: days, p_limit: 10 }),
            }),
            supabaseRequest<Array<{ category_name: string; revenue: number }>>(
              "/rest/v1/rpc/admin_revenue_by_category",
              { method: "POST", body: JSON.stringify({ p_days: days }) },
            ),
            supabaseRequest<
              Array<{ order_status: string; orders_count: number }>
            >("/rest/v1/rpc/admin_orders_by_status", {
              method: "POST",
              body: "{}",
            }),
            supabaseRequest<
              Array<{
                total_revenue: number;
                paid_order_count: number;
                average_order_value: number;
              }>
            >("/rest/v1/rpc/admin_analytics_summary", {
              method: "POST",
              body: JSON.stringify({ p_days: days }),
            }),
          ]);
        const summary = summaryRows[0] ?? {
          total_revenue: 0,
          paid_order_count: 0,
          average_order_value: 0,
        };
        return {
          sales,
          orders,
          popular,
          categories,
          statuses,
          summary: {
            revenue: Number(summary.total_revenue),
            orderCount: Number(summary.paid_order_count),
            averageOrderValue: Number(summary.average_order_value),
          },
        };
      }),
    listCustomers: (page = 1, pageSize = 25) =>
      result(async () => {
        await requireAdmin();
        const size = Math.min(100, Math.max(1, pageSize));
        const offset = (Math.max(1, page) - 1) * size;
        const rows = await supabaseRequest<
          Array<Profile & { order_count: number; has_more: boolean }>
        >("/rest/v1/rpc/admin_list_customers", {
          method: "POST",
          body: JSON.stringify({ p_limit: size, p_offset: offset }),
        });
        return {
          items: rows.map(({ has_more: _hasMore, ...profile }) => profile),
          page,
          pageSize: size,
          hasMore: rows[0]?.has_more ?? false,
        } satisfies Page<Profile & { order_count: number }>;
      }),
    uploadMenuImage: (
      filename: string,
      body: ArrayBuffer,
      contentType: string,
    ) =>
      result(async () => {
        await requireAdmin();
        if (!["image/jpeg", "image/png", "image/webp"].includes(contentType))
          throw new Error("Unsupported image type");
        const path = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
        await supabaseRequest(
          `/storage/v1/object/menu-images/${encodeURIComponent(path)}`,
          {
            method: "POST",
            headers: { "Content-Type": contentType, "x-upsert": "false" },
            body,
          },
        );
        const base = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
        if (!base) throw new Error("Supabase is not configured");
        return `${base}/storage/v1/object/public/menu-images/${encodeURIComponent(path)}`;
      }),
    uploadRestaurantLogo: (
      filename: string,
      body: ArrayBuffer,
      contentType: string,
    ) =>
      result(async () => {
        await requireAdmin();
        if (!["image/jpeg", "image/png", "image/webp"].includes(contentType))
          throw new Error("Unsupported image type");
        if (body.byteLength > 5 * 1024 * 1024)
          throw new Error("Image must be 5 MB or smaller.");
        const path = `restaurant/${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
        await supabaseRequest(
          `/storage/v1/object/menu-images/${path.split("/").map(encodeURIComponent).join("/")}`,
          {
            method: "POST",
            headers: { "Content-Type": contentType, "x-upsert": "false" },
            body,
          },
        );
        const base = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
        if (!base) throw new Error("Supabase is not configured");
        return `${base}/storage/v1/object/public/menu-images/${path.split("/").map(encodeURIComponent).join("/")}`;
      }),
    deleteMenuImage: (urlOrPath: string) =>
      result(async () => {
        await requireAdmin();
        const path = urlOrPath.startsWith("http")
          ? new URL(urlOrPath).pathname.split("/").pop()
          : urlOrPath.split("/").pop();
        if (path)
          await supabaseRequest(
            `/storage/v1/object/menu-images/${encodeURIComponent(path)}`,
            { method: "DELETE" },
          );
      }),
  },
};

export function unwrap<T>(response: ApiResult<T>): T {
  if (response.error) throw new Error(response.error.message);
  return response.data;
}
