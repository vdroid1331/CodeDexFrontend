import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FREE_INTERVIEW_DAYS, FREE_INTERVIEWS, type Order, type OrderStatus, type Plan, type PlanId, PRICES } from "codedex-shared/contracts";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { billingQuery, forgetOrders, orderQuery, ordersQuery, startCheckout } from "../../api/billing";
import { forgetInterviews } from "../../api/interviews";
import { refresh, useUser } from "../../api/session";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { formatPrice, fullTime } from "../../utils/format";
import { loginPath } from "../../utils/nextPath";
import { hasPremium } from "../../utils/premium";

const BENEFITS = ["See which companies ask a problem, and filter by them", "Practice interviews with the problems of one company", `As many practice interviews as you like, instead of ${FREE_INTERVIEWS} in ${FREE_INTERVIEW_DAYS} days`];
const STATUS_NAMES: Record<OrderStatus, string> = { open: "Not paid", paid: "Paid", failed: "Failed", refunded: "Refunded" };

function PremiumPage() {
  useTitle("Premium");
  const user = useUser();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("order") ?? "";
  const { data: billing, error, refetch } = useQuery(billingQuery);

  return (
    <main className="page">
      <h1>Premium</h1>
      {user && orderId && <OrderNews key={orderId} id={orderId} />}
      {hasPremium(user) && (
        <p className="card-box mt-5" role="status">
          {user?.premiumUntil ? (
            <>
              You have premium until <strong>{fullTime(user.premiumUntil)}</strong>. It doesn&apos;t renew by itself. What you buy now is added to that.
            </>
          ) : (
            "Your role includes everything in premium."
          )}
        </p>
      )}
      <ul className="my-6 flex flex-col gap-2">
        {BENEFITS.map((benefit) => (
          <li key={benefit} className="flex items-center gap-2">
            <span className="ws-good flex-none">
              <Icon name="solved" />
            </span>
            {benefit}
          </li>
        ))}
      </ul>
      {billing ? <Plans plans={billing.plans} isOpen={billing.isOpen} isTest={billing.isTest} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={2} />}
      <p className="mt-4">
        Or swap {PRICES["premium-month"].toLocaleString("en")} <Link className="link" to="/coins">coins</Link> for a month.
      </p>
      {user && <Orders userId={user.id} />}
    </main>
  );
}

function Plans({ plans, isOpen, isTest }: { plans: readonly Plan[]; isOpen: boolean; isTest: boolean }) {
  const user = useUser();
  const navigate = useNavigate();
  const { run, isBusy, error } = useAction();
  const buy = (plan: PlanId) => {
    if (!user) return navigate(loginPath("/premium"));
    run(async () => window.location.assign(await startCheckout(plan)));
  };
  if (!isOpen) return <Empty text="Premium can't be bought at the moment." />;
  const monthly = plans.find(({ months }) => months === 1);
  return (
    <section aria-label="Plans">
      <div className="grid gap-4 sm:grid-cols-2">
        {plans.map((plan) => {
          const saved = monthly ? Math.round((1 - plan.amount / (monthly.amount * plan.months)) * 100) : 0;
          return (
            <div key={plan.id} className="card-box flex flex-col gap-1">
              <h2>{plan.name}</h2>
              <p className="text-2xl font-semibold">{formatPrice(plan.amount, plan.currency)}</p>
              <p className="ws-muted text-sm">{saved > 0 ? `${saved}% less than month by month` : "Paid once"}</p>
              <button className="btn btn-primary btn-sm mt-3" disabled={isBusy || user === undefined} onClick={() => buy(plan.id)}>
                Buy {plan.name.toLowerCase()}
              </button>
            </div>
          );
        })}
      </div>
      {isTest && <p className="ws-warn mt-3 text-sm">This is a test shop: no money moves, and nobody asks for a card.</p>}
      {error && (
        <p role="alert" className="ws-bad mt-3">
          {error}
        </p>
      )}
    </section>
  );
}

/** After coming back from the payment provider. Only what our server heard from it counts. */
function OrderNews({ id }: { id: string }) {
  const user = useUser();
  const queryClient = useQueryClient();
  const { data: order, error } = useQuery(orderQuery(user?.id, id));
  const [isSlow, setIsSlow] = useState(false);
  const status = order?.status;

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 8000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!status || status === "open") return;
    refresh().catch(() => {}); // what the user may do has changed
    forgetOrders(queryClient);
    forgetInterviews(queryClient);
  }, [status, queryClient]);

  if (error) return <Failure error={error} />;
  const text: Record<OrderStatus, string> = {
    open: isSlow ? "This order isn't paid yet. If you did pay, it can take a moment." : "Waiting for the payment…",
    paid: "Thank you! Your payment has arrived.",
    failed: "The payment failed, and nothing was charged. You can try it again.",
    refunded: "This order was refunded.",
  };
  return (
    <p role="status" className={`card-box mt-5 flex items-center gap-3 ${status === "paid" ? "ws-good" : status === "failed" ? "ws-bad" : ""}`}>
      {(!status || status === "open") && !isSlow && <span className="ws-spinner" />}
      {text[status ?? "open"]}
    </p>
  );
}

function Orders({ userId }: { userId: string }) {
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(ordersQuery(userId, page));
  if (error) return <Failure error={error} onRetry={refetch} />;
  if (!data || data.pagination.total === 0) return null;
  return (
    <section className="mt-8" aria-label="Your orders">
      <h2 className="mb-3">Your orders</h2>
      <ul className="row-list">
        {data.items.map((order: Order) => (
          <li key={order.id} className="row-link flex-wrap">
            <span className="flex-1">Premium for {order.plan === "yearly" ? "one year" : "one month"}</span>
            <span className={order.status === "paid" ? "ws-good" : order.status === "failed" ? "ws-bad" : "ws-muted"}>{STATUS_NAMES[order.status]}</span>
            <span className="w-24 text-right">{formatPrice(order.amount, order.currency)}</span>
            <time className="ws-muted w-44 text-right text-sm" dateTime={order.createdAt}>
              {fullTime(order.paidAt ?? order.createdAt)}
            </time>
          </li>
        ))}
      </ul>
      <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </section>
  );
}

export default PremiumPage;
