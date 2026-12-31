export function toSelectOptions(items = []) {
  return items.flatMap((item) => {
    if (typeof item === 'string') return item.trim() ? [{ value: item, label: item }] : [];
    if (!item || typeof item !== 'object') return [];

    const value = item.value ?? item.nome;
    const label = item.label ?? item.nome ?? value;
    return value === undefined || value === null || label === undefined || label === null
      ? []
      : [{ value, label }];
  });
}
