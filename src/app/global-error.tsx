"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui", display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <h1>Something went wrong</h1>
          <button onClick={reset} style={{ marginTop: 12, padding: "8px 16px", borderRadius: 12, background: "#111c3d", color: "white", border: 0 }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
