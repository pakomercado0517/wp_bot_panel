export function appointmentCustomerLabel(customer) {
    const name = customer.name?.trim();
    return name && name.length > 0 ? name : customer.phoneNumber;
}
export function appointmentStatusLabel(status) {
    if (status === 'PENDING')
        return 'Pendiente';
    if (status === 'CONFIRMED')
        return 'Confirmada';
    return 'Cancelada';
}
export function cancelAppointmentMessage(customer, when) {
    return `¿Cancelar la cita de ${customer} del ${when}? El horario queda libre. El cliente no recibe un WhatsApp.`;
}
