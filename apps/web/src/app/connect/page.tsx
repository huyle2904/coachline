import { redirect } from "next/navigation";
import { PairingApproval } from "../../components/PairingApproval";
import { getLearnerSession } from "../../lib/auth";
import { getAgentPairing } from "../../lib/pairing";

export default async function ConnectPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const params = await searchParams;
  const userCode = params.code?.trim().toUpperCase() ?? "";
  if (!/^[A-Z2-9]{4}-[A-Z2-9]{4}$/u.test(userCode)) {
    return <main className="center-shell"><h1>Invalid connection code</h1><p>Start `coachline connect` again to create a new code.</p></main>;
  }
  const session = await getLearnerSession();
  if (!session || session.isDemo) redirect(`/auth/login?returnTo=${encodeURIComponent(`/connect?code=${userCode}`)}`);
  const pairing = await getAgentPairing(userCode);
  if (!pairing) return <main className="center-shell"><h1>Connection not found</h1><p>Start `coachline connect` again to create a new code.</p></main>;
  return (
    <main className="auth-shell">
      <PairingApproval
        userCode={pairing.userCode}
        deviceName={pairing.deviceName}
        agentKinds={pairing.agentKinds}
        scope={pairing.scope}
        status={pairing.status}
      />
    </main>
  );
}
