import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NOTIFICATION_TOPICS, type NotificationSettings, type NotificationTopic } from "codedex-shared/contracts";

import { notificationSettingsQuery, saveNotificationSettings } from "../../api/notifications";
import { useUser } from "../../api/session";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import { FormError } from "./parts";

const TOPICS: Record<NotificationTopic, { name: string; text: string }> = {
  discussions: { name: "Discussions", text: "Comments on your posts, and replies to you" },
  moderation: { name: "Moderation", text: "What moderators do with your posts and comments" },
  contests: { name: "Contests", text: "Before your contests start, and announcements in them" },
  ratings: { name: "Ratings", text: "Your new rating after a contest" },
};
const PLACES = [
  { place: "app", name: "Here" },
  { place: "email", name: "Email" },
] as const;

/** What the user is told, and where. Saved at once. */
function NotificationChoices() {
  const query = notificationSettingsQuery(useUser()?.id);
  const { data: settings, error, refetch } = useQuery(query);
  const queryClient = useQueryClient();
  const { run, isBusy, error: saveError } = useAction();
  if (!settings) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={4} />;

  const change = (topic: NotificationTopic, place: "app" | "email", isOn: boolean) =>
    run(async () => {
      const next = { ...settings, [topic]: { ...settings[topic], [place]: isOn } } as NotificationSettings;
      queryClient.setQueryData(query.queryKey, await saveNotificationSettings(next));
    });
  return (
    <>
      <table className="table">
        <thead>
          <tr>
            <th scope="col">About</th>
            {PLACES.map(({ place, name }) => (
              <th key={place} scope="col" className="text-center">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {NOTIFICATION_TOPICS.map((topic) => (
            <tr key={topic}>
              <th scope="row" className="font-normal">
                {TOPICS[topic].name}
                <span className="ws-muted block text-sm">{TOPICS[topic].text}</span>
              </th>
              {PLACES.map(({ place, name }) => (
                <td key={place} className="text-center">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    aria-label={`${TOPICS[topic].name}: ${name}`}
                    checked={settings[topic][place]}
                    disabled={isBusy || (topic === "moderation" && place === "app")}
                    onChange={({ target }) => change(topic, place, target.checked)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <FormError>{saveError}</FormError>
    </>
  );
}

export default NotificationChoices;
