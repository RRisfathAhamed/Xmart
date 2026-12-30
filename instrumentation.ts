export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { pollDeadlines } = await import("./app/deadlines");
    const runtime = globalThis as typeof globalThis & {
      xmartDeadlines?: NodeJS.Timeout;
    };
    if (!runtime.xmartDeadlines) {
      const { pollPrices } = await import("./app/market-services");
      const { pollTasks } = await import("./app/automation");
      runtime.xmartDeadlines = setInterval(() => {
        void pollDeadlines();
        void pollTasks();
        void pollPrices().catch(err=>console.error("Price watches",err.message));
      }, 30000);
      void pollTasks();
      runtime.xmartDeadlines.unref();
      void pollDeadlines();
    }
  }
}
