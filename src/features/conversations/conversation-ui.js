import { formatAppointmentWhen } from '@/features/agenda/appointment-time';
const FLOW_STEP_LABELS = {
    MENU: 'Menú',
    CATALOG: 'Catálogo',
    BOOK_SERVICE: 'Elegir servicio',
    BOOK_DATE: 'Elegir fecha',
    BOOK_SLOT: 'Elegir horario',
    BOOK_CONFIRM: 'Confirmar cita',
    MY_APPOINTMENTS: 'Mis citas',
    APPOINTMENT_ACTION: 'Cancelar o cambiar',
    CANCEL_CONFIRM: 'Confirmar cancelación',
    RESCHEDULE_DATE: 'Elegir día',
    RESCHEDULE_SLOT: 'Elegir horario',
    RESCHEDULE_CONFIRM: 'Confirmar cambio',
};
export function handoffToMode(status) {
    return status === 'HUMAN_HANDLING' ? 'human' : 'bot';
}
export function authorToRole(author) {
    switch (author) {
        case 'CUSTOMER':
            return 'customer';
        case 'HUMAN':
            return 'human';
        case 'BOT':
            return 'bot';
    }
}
export function roleLabel(role) {
    if (role === 'customer')
        return 'Cliente';
    if (role === 'human')
        return 'Equipo';
    return 'Bot';
}
export function customerDisplayName(chat) {
    const name = chat.customer.name?.trim();
    return name && name.length > 0 ? name : 'Cliente';
}
export function flowStepLabel(step) {
    return FLOW_STEP_LABELS[step];
}
export function filterConversations(chats, filter) {
    if (filter === 'bot') {
        return chats.filter((chat) => handoffToMode(chat.handoffStatus) === 'bot');
    }
    if (filter === 'human') {
        return chats.filter((chat) => handoffToMode(chat.handoffStatus) === 'human');
    }
    return chats;
}
export function formatMessageTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
        return '';
    }
    return new Intl.DateTimeFormat('es-MX', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(date);
}
export function formatConversationAppointmentLine(appointment, timeZone) {
    const when = formatAppointmentWhen(appointment.startsAt, timeZone);
    const detail = `${appointment.serviceName} · ${appointment.staffName} · ${when}`;
    if (appointment.status === 'CANCELLED') {
        return `Cancelada · ${detail}`;
    }
    return detail;
}
export function formatRelativeActivity(iso) {
    if (!iso) {
        return 'Sin actividad';
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
        return 'Sin actividad';
    }
    return new Intl.DateTimeFormat('es-MX', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(date);
}
