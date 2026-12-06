import { AdminGate } from "@/components/AdminGate";
import { ActivityFeed } from "./activity-feed";

export default function ActivityPage() {
  return (
    <AdminGate>
      <ActivityFeed />
    </AdminGate>
  );
}
