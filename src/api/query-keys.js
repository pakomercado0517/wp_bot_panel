export const queryKeys = {
    health: ['health'],
    business: {
        all: ['business'],
        detail: () => [...queryKeys.business.all, 'detail'],
        whatsappStatus: () => [...queryKeys.business.all, 'whatsapp', 'status'],
        whatsappConnection: () => [...queryKeys.business.all, 'whatsapp', 'connection'],
    },
    conversations: {
        all: ['conversations'],
        list: () => [...queryKeys.conversations.all, 'list'],
        messages: (conversationId) => [...queryKeys.conversations.all, 'messages', conversationId],
    },
    closures: {
        all: ['closures'],
        list: () => [...queryKeys.closures.all, 'list'],
    },
    catalog: {
        all: ['catalog'],
        list: () => [...queryKeys.catalog.all, 'list'],
        detail: (id) => [...queryKeys.catalog.all, 'detail', id],
    },
    staff: {
        all: ['staff'],
        list: () => [...queryKeys.staff.all, 'list'],
    },
    appointments: {
        all: ['appointments'],
        day: (date) => [...queryKeys.appointments.all, 'day', date],
        book: (from, to, staffId, status) => [...queryKeys.appointments.all, 'book', from, to, staffId, status],
    },
    operator: {
        all: ['operator'],
        whatsapp: (businessId) => [...queryKeys.operator.all, 'whatsapp', businessId],
    },
};
