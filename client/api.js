export async function api(path, method = "GET", data) {
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 401 && path !== "login" && path !== "me")
      location.reload();
    throw Error(body.error || "Could not reach Sweety. Try again.");
  }
  if (response.headers.get("content-type")?.includes("application/json"))
    return response.json();
}
