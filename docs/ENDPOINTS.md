# Customer and admin endpoints

The app talks to Supabase directly through the shared typed layer in `src/api/index.ts`. Table access uses PostgREST, protected business operations use SQL RPCs, and payments/account deletion use Edge Functions. The app only uses the publishable/anon key; the service-role key belongs on the server or in local test setup.

## Inventory

| Endpoint | Type | Purpose | Caller | Status |
|---|---|---|---|---|
| `/auth/v1/signup`, `/auth/v1/token?grant_type=password`, `/auth/v1/logout` | Auth | Register and sign in/out | Guest/customer/admin | DONE |
| `/auth/v1/recover`, `/auth/v1/user` | Auth | Reset password, update email/password | Guest/customer/admin | DONE in API layer; not exposed in screens |
| `GET /rest/v1/restaurant_info` | Table REST | Public restaurant profile | Guest/customer | DONE; RLS hides it when closed |
| `GET /rest/v1/categories`, `/food_items`, `/food_option_groups`, `/food_options` | Table REST | Browse available menu and options | Guest/customer | DONE |
| `GET/PATCH /rest/v1/profiles` | Table REST | Read/update own profile fields | Customer/admin | DONE; RLS and column grants protect role/email |
| `POST /rest/v1/rpc/place_order` | RPC | Validate cart, price server-side, create order idempotently | Customer | DONE |
| `GET /rest/v1/orders`, `/order_items` | Table REST | Read own order history/details | Customer | DONE; RLS scopes rows to owner |
| `POST /rest/v1/rpc/cancel_my_order` | RPC | Cancel own pending unpaid order | Customer | DONE |
| `GET/DELETE /rest/v1/payment_methods`, `POST /rest/v1/rpc/set_default_payment_method` | REST/RPC | List masked cards, change default, delete own card | Customer | DONE; token column is not selectable |
| `POST /functions/v1/paystack-initialize`, `paystack-verify`, `paystack-add-card`, `delete-my-account` | Edge Function | Payment and account lifecycle | Customer | DONE |
| `POST /functions/v1/paystack-webhook` | Edge Function | Verify and deduplicate provider events | Paystack | DONE |
| `GET/POST/PATCH/DELETE /rest/v1/food_items` | Table REST | Admin menu management | Admin | DONE; RLS requires admin; order snapshots survive food deletion |
| `GET/POST/PATCH /rest/v1/categories`, `POST /rpc/admin_delete_category` | REST/RPC | Admin category management | Admin | DONE after applying migration `202612150005` |
| `/rest/v1/food_option_groups`, `/food_options` | Table REST | Admin option group/option management | Admin | DONE; RLS requires admin and database constraints validate bounds |
| `/storage/v1/object/menu-images/*` | Storage REST | Upload/delete menu photos and restaurant logo | Admin | DONE; bucket policy and 5 MB image limit apply |
| `GET/PATCH /rest/v1/restaurant_info` | Table REST | Read/edit restaurant settings | Admin | DONE; RLS requires admin |
| `GET /rest/v1/orders` | Table REST | Filter and paginate all orders, including snapshots | Admin | DONE in API layer; RLS requires admin |
| `GET /rest/v1/orders?id=...` | Table REST | Read one order with lines and status history | Admin | DONE in API layer |
| `POST /rest/v1/rpc/admin_update_order_status` | RPC | Enforce allowed order status transitions | Admin | DONE |
| `POST /rest/v1/rpc/admin_list_customers` | RPC | Page customer list with order counts | Admin | DONE after applying migration `202612150005` |
| `POST /rest/v1/rpc/admin_sales_per_day`, `admin_orders_per_day`, `admin_best_selling_items`, `admin_revenue_by_category`, `admin_orders_by_status` | RPC | Admin analytics in Johannesburg time | Admin | DONE |
| `POST /rest/v1/rpc/admin_analytics_summary` | RPC | Paid revenue, paid order count and average | Admin | DONE after applying migration `202612150005` |

The old custom `/api/...` transport has been removed from the app. The admin screens now use the same Supabase project as customer flows. The shared API returns `{ data, error }`, where errors contain a safe stable code/message and never expose the raw Supabase response.

## Permission matrix

| Endpoint group | Guest | Customer | Admin |
|---|---:|---:|---:|
| Restaurant and available menu reads | Yes | Yes | Yes |
| Sign-up, sign-in, reset password | Yes | Yes | Yes |
| Own profile and own cards | No | Own records | Own records |
| Place/read/cancel own orders | No | Own records; cancellation only pending/unpaid | Read all; status changes only through RPC |
| Payment initialization/verification/account deletion | No | Own order/account only | No |
| Menu, category, option and restaurant writes | No | No | Yes |
| All order reads and status transitions | No | No | Yes |
| Customer list and analytics | No | No | Yes |
| Payment provider tokens, manual payment marking, order totals/items edits | No | No | No client access |

## Role setup and deployment

The customer-list, analytics-summary, and guarded category-delete RPCs, restaurant logo column, and Auth email/profile sync trigger are introduced by `backend/migrations/202612150005_admin_endpoint_support.sql`. You confirmed that migration and the preceding migrations ran successfully in your Supabase project through pgAdmin. A newly created customer account must still be promoted by the project owner before it can use admin endpoints; see [the role setup guide](BACKEND_SETUP.md).
