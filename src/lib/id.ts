let counter = 0;
export const makeId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter += 1)}`;
