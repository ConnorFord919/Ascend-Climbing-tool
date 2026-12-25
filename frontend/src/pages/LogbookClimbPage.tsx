import ClimbHistory from "../components/climbs/ClimbHistory";
import PageLoader from "../components/PageLoader";

// A sent climb: its notes in date order, ending with when it was sent.
function LogbookClimbPage() {
  return (
    <ClimbHistory
      backTo="/logbook"
      backLabel="Logbook"
      loader={<PageLoader label="Loading the climb…" />}
      showSendDate
    />
  );
}

export default LogbookClimbPage;
