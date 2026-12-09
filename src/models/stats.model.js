import { query } from '../config/db.js';

export async function dashboard() {
  const money = `status IN ('paid','processing','shipped','delivered')`;
  const [orders, revenue, lowStock, requests, products] = await Promise.all([
    query(`SELECT COUNT(*) FILTER (WHERE status = 'paid')::int AS "toProcess",
                  COUNT(*) FILTER (WHERE status IN ('processing','shipped'))::int AS "inProgress"
             FROM orders`),
    query(`SELECT COALESCE(SUM(total) FILTER (WHERE paid_at >= date_trunc('month', now())), 0)::int AS "thisMonth",
                  COALESCE(SUM(total), 0)::int AS "allTime"
             FROM orders WHERE ${money}`),
    query(`SELECT id, name, stock FROM products WHERE is_active AND stock <= 2 ORDER BY stock, name LIMIT 8`),
    query(`SELECT COUNT(*)::int AS n FROM custom_requests WHERE status = 'new'`),
    query(`SELECT COUNT(*)::int AS n FROM products WHERE is_active`),
  ]);
  return {
    ordersToProcess: orders.rows[0].toProcess,
    ordersInProgress: orders.rows[0].inProgress,
    revenueThisMonth: revenue.rows[0].thisMonth,
    revenueAllTime: revenue.rows[0].allTime,
    lowStock: lowStock.rows,
    newCustomRequests: requests.rows[0].n,
    activeProducts: products.rows[0].n,
  };
}
