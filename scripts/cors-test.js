/* Verify CORS preflight for every origin the Next.js dev server may use.
 * The dev server picks 3000, 3001, ... depending on which port is free, so
 * the backend must accept any localhost port while staying closed to others. */
(async () => {
  let failed = false;

  const origins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
  ];

  for (const origin of origins) {
    const res = await fetch("http://localhost:8000/api/login", {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    const acao = res.headers.get("access-control-allow-origin");
    const ok =
      res.status >= 200 && res.status < 300 && acao === origin;
    console.log(
      `${ok ? "PASS" : "FAIL"}  preflight ${origin} -> ${res.status} ACAO=${acao}`,
    );
    if (!ok) failed = true;
  }

  // Foreign origins must stay blocked: no Access-Control-Allow-Origin at all.
  const evil = await fetch("http://localhost:8000/api/login", {
    method: "OPTIONS",
    headers: {
      Origin: "http://evil.example.com",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  const evilAcao = evil.headers.get("access-control-allow-origin");
  const evilOk = evilAcao === null;
  console.log(
    `${evilOk ? "PASS" : "FAIL"}  foreign origin blocked (ACAO=${evilAcao})`,
  );
  if (!evilOk) failed = true;

  console.log(
    failed
      ? "FAIL  CORS misconfigured"
      : "PASS  CORS allows any localhost port, foreign origins blocked",
  );
  if (failed) process.exitCode = 1;
})();
