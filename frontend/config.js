window.SNEAKERS_API_URL = window.SNEAKERS_API_URL || (
  ['localhost', '127.0.0.1'].includes(location.hostname)
    ? `${location.protocol}//${location.hostname}:5000/api`
    : `${location.origin}/api`
);