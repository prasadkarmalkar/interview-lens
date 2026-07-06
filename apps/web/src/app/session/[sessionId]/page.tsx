
const Session = async ({ params }: { params: Promise<{ sessionId: string }> }) => {
  const { sessionId } = await params;

  return (
    <div>Session {sessionId}</div>
  )
}

export default Session;