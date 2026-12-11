import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cancelAppointment } from '@/api/appointments';
import { ApiRequestError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
export function cancelErrorMessage(error) {
    if (!(error instanceof ApiRequestError)) {
        return 'No se pudo cancelar la cita.';
    }
    if (error.error.code === 'APPOINTMENT_NOT_FOUND') {
        return 'Esa cita ya no está disponible.';
    }
    if (error.error.code === 'RATE_LIMITED') {
        return error.error.message || 'Demasiadas consultas. Espera un momento.';
    }
    return error.error.message || 'No se pudo cancelar la cita.';
}
export function useCancelAppointment() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: cancelAppointment,
        onSuccess: (updated) => {
            queryClient.setQueriesData({ queryKey: [...queryKeys.appointments.all, 'book'] }, (current) => {
                if (!current) {
                    return current;
                }
                return {
                    ...current,
                    appointments: current.appointments.map((item) => item.id === updated.id ? updated : item),
                };
            });
            queryClient.setQueriesData({ queryKey: [...queryKeys.appointments.all, 'day'] }, (current) => {
                if (!current) {
                    return current;
                }
                return {
                    ...current,
                    appointments: current.appointments.map((item) => item.id === updated.id
                        ? { ...item, status: updated.status }
                        : item),
                };
            });
            void queryClient.invalidateQueries({
                queryKey: queryKeys.conversations.list(),
            });
        },
        onError: (error) => {
            if (error instanceof ApiRequestError &&
                error.error.code === 'APPOINTMENT_NOT_FOUND') {
                void queryClient.invalidateQueries({
                    queryKey: queryKeys.appointments.all,
                });
            }
        },
    });
}
