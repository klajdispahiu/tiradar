import { ScreenPlaceholder } from "../../components/ScreenPlaceholder";

export default function MapScreen() {
  return (
    <ScreenPlaceholder
      icon="map"
      title="Live Tirana Map"
      subtitle="Centered on Skanderbeg Square (41.3275, 19.8187). PostGIS pins will render here in Phase 3."
      badge="Milestone 2.2 · Map Shell"
    />
  );
}