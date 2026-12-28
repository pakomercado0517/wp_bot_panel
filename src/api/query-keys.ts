export const queryKeys = {
  health: ['health'] as const,
  business: {
    all: ['business'] as const,
    detail: () => [...queryKeys.business.all, 'detail'] as const,
    billing: () => [...queryKeys.business.all, 'billing'] as const,
    whatsappStatus: () =>
      [...queryKeys.business.all, 'whatsapp', 'status'] as const,
    whatsappConnection: () =>
      [...queryKeys.business.all, 'whatsapp', 'connection'] as const,
  },
  conversations: {
    all: ['conversations'] as const,
    list: () => [...queryKeys.conversations.all, 'list'] as const,
    messages: (conversationId: string) =>
      [...queryKeys.conversations.all, 'messages', conversationId] as const,
  },
  closures: {
    all: ['closures'] as const,
    list: () => [...queryKeys.closures.all, 'list'] as const,
  },
  catalog: {
    all: ['catalog'] as const,
    list: () => [...queryKeys.catalog.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.catalog.all, 'detail', id] as const,
  },
  staff: {
    all: ['staff'] as const,
    list: () => [...queryKeys.staff.all, 'list'] as const,
  },
  appointments: {
    all: ['appointments'] as const,
    day: (date: string) =>
      [...queryKeys.appointments.all, 'day', date] as const,
    book: (from: string, to: string, staffId: string, status: string) =>
      [...queryKeys.appointments.all, 'book', from, to, staffId, status] as const,
  },
  operator: {
    all: ['operator'] as const,
    businesses: () => [...queryKeys.operator.all, 'businesses'] as const,
    business: (businessId: string) =>
      [...queryKeys.operator.all, 'business', businessId] as const,
    catalog: (businessId: string) =>
      [...queryKeys.operator.all, 'catalog', businessId] as const,
    staff: (businessId: string) =>
      [...queryKeys.operator.all, 'staff', businessId] as const,
    billing: (businessId: string) =>
      [...queryKeys.operator.all, 'billing', businessId] as const,
    payments: (businessId: string) =>
      [...queryKeys.operator.all, 'payments', businessId] as const,
    whatsapp: (businessId: string) =>
      [...queryKeys.operator.all, 'whatsapp', businessId] as const,
    whatsappStatus: (businessId: string) =>
      [...queryKeys.operator.all, 'whatsapp-status', businessId] as const,
  },
} as const
