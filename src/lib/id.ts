let counter = 0;
// For the server, which needs UUIDs. They only have to be different from each other, not secret.
export const makeUuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const digit = Math.floor(Math.random() * 16);
  return (c === 'x' ? digit : (digit % 4) + 8).toString(16);
});

export const makeId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter += 1)}`;
