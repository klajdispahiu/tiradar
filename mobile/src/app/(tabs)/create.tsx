import { ScreenPlaceholder } from "../../components/ScreenPlaceholder";

export default function CreateReportScreen() {
  return (
    <ScreenPlaceholder
      icon="camera"
      title="Report an Issue"
      subtitle="Snap a photo, pin the GPS location, and publish a fresh report with automatic expiry."
      badge="Requires Auth · Phase 4"
    />
  );
}