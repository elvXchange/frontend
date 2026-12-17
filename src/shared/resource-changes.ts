// Local writes use the same resource names as server invalidations.
export function mutationResources(path: string): string[] {
  if (path.startsWith('/auth/')) return [];
  if (path.startsWith('/profile')) return ['/auth/me', '/users'];
  if (path.startsWith('/users') || path.startsWith('/blocked-pan'))
    return [
      '/users',
      '/blocks',
      '/blocked-pan',
      '/workflow/buyers',
      '/operations/callers',
    ];
  if (path.startsWith('/operations/catalog/'))
    return [path, '/operations/callers', '/operations/activity'];
  if (path.startsWith('/operations/callers/'))
    return ['/operations/callers', '/operations/activity'];
  if (path.startsWith('/files/')) {
    const [, , owner, id] = path.split('/');
    return [
      `/files?id=${id}&owner=${owner}`,
      ...(owner === 'lot' ? ['/auctions', '/workflow/lots'] : []),
    ];
  }
  if (path.endsWith('/watchlist') || path.endsWith('/auto/stop'))
    return ['/auctions', '/buyer-lots'];
  if (path.startsWith('/workflow/images/'))
    return ['/files', '/auctions', '/workflow/lots'];
  if (/^\/workflow\/(finance|credit)/.test(path))
    return ['/workflow/finance', '/operations/activity'];
  if (path.startsWith('/workflow/insurers')) return ['/workflow/insurers'];
  if (path.startsWith('/workflow/notifications'))
    return ['/workflow/notifications'];
  if (path.includes('/quotation-email')) return ['/workflow/notifications'];
  if (path.endsWith('/receipt'))
    return ['/workflow/lots', '/files', '/operations/activity'];
  if (path.endsWith('/payment'))
    return ['/workflow/lots', '/workflow/finance', '/operations/activity'];
  if (path.includes('/preview') || path.includes('/template')) return [];
  if (/^\/(auctions|lots|workflow\/|seller\/)/.test(path))
    return [
      '/auctions',
      '/workflow/lots',
      '/workflow/finance',
      '/buyer-lots',
      '/operations/activity',
    ];
  return [];
}
