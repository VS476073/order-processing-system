/** Calls the backend. Throws an Error with a message that can be shown to the visitor. */
export async function api(path, body) {
  const response = await fetch(`/api${path}`, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (response.ok) {
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  const problem = await response.json().catch(() => ({}));
  const error = new Error(
    Object.values(problem.errors ?? {}).flat().join(' ') ||
    problem.detail ||
    {
      401: 'Please sign in first.',
      403: 'This account cannot do that.',
      404: 'This was not found.',
      429: 'Too many tries. Wait a minute, then try again.',
    }[response.status] ||
    'The server did not answer. Try again in a moment.');
  error.status = response.status;
  throw error;
}
