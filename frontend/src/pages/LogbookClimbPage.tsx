import ClimbHistory from "../components/climbs/ClimbHistory";

// A sent climb: its notes in date order, ending with when it was sent.
function LogbookClimbPage() {
  return <ClimbHistory backTo="/logbook" backLabel="Logbook" showSendDate />;
}

export default LogbookClimbPage;
