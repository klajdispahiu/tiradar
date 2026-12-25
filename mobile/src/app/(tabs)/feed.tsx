import { ScreenPlaceholder } from "../../components/ScreenPlaceholder";

export default function FeedScreen() {
  return (
    <ScreenPlaceholder
      icon="list"
      title="Nearby Civic Feed"
      subtitle="Browse active potholes, water outages, and transit updates around your Tirana neighborhood."
      badge="Ready for /api/reports/"
    />
  );
}