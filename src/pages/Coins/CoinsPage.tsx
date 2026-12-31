import { useQuery, useQueryClient } from "@tanstack/react-query";
import { COINS, MAX_FILLED_DAYS, MIN_RANKED_PARTICIPANTS, MISSED_DAYS_BACK, PRICES, VISITS_IN_A_ROW, type Wallet } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { buyItem, forgetCoins, walletQuery } from "../../api/coins";
import { forgetInterviews } from "../../api/interviews";
import { activityQuery, dailyQuery, forgetSubmissions } from "../../api/queries";
import { refresh, useUser } from "../../api/session";
import Icon, { type IconName } from "../../components/Icon";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { loginPath } from "../../utils/nextPath";
import { readPage } from "../../utils/page";
import CoinHistory from "./CoinHistory";
import problemName from "../../utils/problemName";

const PREMIUM = PRICES["premium-month"];
const MISSED_DAY = PRICES["missed-day"];
const LIST = new Intl.ListFormat("en");
const dayName = (date: string) => new Date(date).toLocaleDateString("en", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });

/** How to earn coins, and what to do with them. */
function CoinsPage() {
  useTitle("Coins");
  const user = useUser();
  const [searchParams] = useSearchParams();
  const { data: wallet, error, refetch } = useQuery(walletQuery(user?.id));
  return (
    <main className="page">
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <h1 className="mr-auto">Coins</h1>
        {wallet && (
          <p className="flex items-center gap-2 text-2xl font-bold" role="status" aria-label="Your balance">
            <span className="ws-warn">
              <Icon name="coin" />
            </span>
            {wallet.balance.toLocaleString("en")}
          </p>
        )}
        {user === null && (
          <Link className="btn btn-primary btn-sm" to={loginPath("/coins")}>
            Log in to collect them
          </Link>
        )}
      </div>
      {error && <Failure error={error} onRetry={refetch} />}
      {user && !wallet && !error && <Loading rows={3} />}
      <div className="flex flex-col gap-8">
        <Earn wallet={wallet} />
        <Store wallet={wallet} />
        {user && <CoinHistory userId={user.id} page={readPage(searchParams)} />}
      </div>
    </main>
  );
}

function Earn({ wallet }: { wallet?: Wallet }) {
  const user = useUser();
  const { data: daily } = useQuery(dailyQuery(user === null ? null : user?.id));
  const isSolved = daily?.problem.progress === "solved";
  const rows: { icon: IconName; title: string; text: string; coins: string; to?: string; isDone?: boolean }[] = [
    { icon: "day", title: "Visit CodeDex", text: "Once a day, by itself", coins: `+${COINS.visit}`, isDone: wallet?.hasVisitedToday },
    { icon: "flame", title: `Visit ${VISITS_IN_A_ROW} days in a row`, text: wallet ? `${wallet.visitsInRow} of ${VISITS_IN_A_ROW} days` : "Then it starts again", coins: `+${COINS.visits}` },
    { icon: "solved", title: "Solve the daily problem", text: daily ? problemName(daily.problem) : "On its day, which ends at midnight in India (IST)", coins: `+${COINS.daily}`, to: daily && `/problems/${daily.problem.slug ?? daily.problem._id}`, isDone: isSolved },
    { icon: "badge", title: "Solve every daily problem of a month", text: wallet ? `${wallet.dailyThisMonth} so far this month` : "Each on its day", coins: `+${COINS.dailyMonth}` },
    { icon: "trophy", title: "Take part in a rated contest", text: `Submit something. With ${MIN_RANKED_PARTICIPANTS} or more participants, the first three get ${LIST.format(COINS.contestRanks.map(String))} more`, coins: `+${COINS.contest}`, to: "/contests" },
  ];
  return (
    <section aria-label="Earn coins">
      <h2 className="mb-3">Earn coins</h2>
      <ul className="row-list">
        {rows.map(({ icon, title, text, coins, to, isDone }) => (
          <li key={title} className="flex items-center gap-4 px-4 py-3">
            <span className="ws-muted flex-none">
              <Icon name={icon} />
            </span>
            <div className="min-w-0 flex-1">
              {to ? (
                <Link className="font-semibold hover:underline" to={to}>
                  {title}
                </Link>
              ) : (
                <p className="font-semibold">{title}</p>
              )}
              <p className="ws-muted text-sm">{text}</p>
            </div>
            {isDone && <span className="ws-good text-sm">Done today</span>}
            <b className="ws-warn tabular-nums">{coins}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Store({ wallet }: { wallet?: Wallet }) {
  const user = useUser();
  const queryClient = useQueryClient();
  const { data: activity } = useQuery({ ...activityQuery(user?.id ?? "", 1), enabled: Boolean(user) });
  const [chosen, setChosen] = useState("");
  const [news, setNews] = useState("");
  const { run, isBusy, error } = useAction();
  const missed = activity?.missedDays ?? [];
  const day = missed.includes(chosen) ? chosen : (missed[0] ?? "");
  const missing = (price: number) => (wallet && wallet.balance < price ? `${(price - wallet.balance).toLocaleString("en")} more needed` : "");

  async function buy(item: Parameters<typeof buyItem>[0], question: string, thanks: string) {
    if (!window.confirm(question)) return;
    setNews("");
    const isBought = await run(async () => {
      await buyItem(item);
      if (item.item === "premium-month") await refresh().catch(() => {}); // what the user may do has changed
    });
    forgetCoins(queryClient);
    if (!isBought) return;
    setNews(thanks);
    forgetInterviews(queryClient);
    forgetSubmissions(queryClient);
  }

  return (
    <section aria-label="Store">
      <h2 className="mb-3">Store</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Item title="One month of premium" price={PREMIUM} text="Companies of problems, and as many interviews as you like. It is added to what you have.">
          <button
            className="btn btn-primary btn-sm"
            disabled={isBusy || !wallet || wallet.balance < PREMIUM}
            onClick={() => buy({ item: "premium-month" }, `Swap ${PREMIUM} coins for a month of premium?`, "You have a month more of premium.")}
          >
            Get premium
          </button>
          <span className="ws-muted text-sm">{missing(PREMIUM)}</span>
        </Item>
        <Item title="A missed day" price={MISSED_DAY} text={`Fills in a day of the last ${MISSED_DAYS_BACK} without an accepted solution, so that your streak goes on. ${MAX_FILLED_DAYS} a month.`}>
          {missed.length > 0 && (
            <select className="select select-bordered select-sm" aria-label="Day" value={day} onChange={(event) => setChosen(event.target.value)}>
              {missed.map((date) => (
                <option key={date} value={date}>
                  {dayName(date)}
                </option>
              ))}
            </select>
          )}
          <button
            className="btn btn-primary btn-sm"
            disabled={isBusy || !day || !wallet || wallet.fillsLeft === 0 || wallet.balance < MISSED_DAY}
            onClick={() => buy({ item: "missed-day", date: day }, `Swap ${MISSED_DAY} coins for ${dayName(day)}?`, `${dayName(day)} counts for your streak now.`)}
          >
            Fill it in
          </button>
          <span className="ws-muted text-sm">{activity && missed.length === 0 ? "You have missed no day" : wallet?.fillsLeft === 0 ? "No more this month" : missing(MISSED_DAY)}</span>
        </Item>
      </div>
      {news && (
        <p role="status" className="ws-good mt-3">
          {news}
        </p>
      )}
      {error && (
        <p role="alert" className="ws-bad mt-3">
          {error}
        </p>
      )}
      <p className="ws-muted mt-3 text-sm">Coins can&apos;t be bought, sent to others or paid out.</p>
    </section>
  );
}

function Item({ title, price, text, children }: { title: string; price: number; text: string; children: React.ReactNode }) {
  return (
    <div className="card-box flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="!text-base font-semibold">{title}</h3>
        <b className="ws-warn inline-flex items-center gap-1 tabular-nums">
          <Icon name="coin" />
          {price.toLocaleString("en")}
        </b>
      </div>
      <p className="ws-muted flex-1 text-sm">{text}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

export default CoinsPage;
