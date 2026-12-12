import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listAppointmentBook } from "@/api/appointments";
import { ApiRequestError } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import { formatAppointmentWhen, formatClock, formatDayHeading, groupByWallDate, isBookRangeAllowed, MAX_BOOK_RANGE_DAYS, recentBookRange, todayInTimeZone, upcomingBookRange, wallDateKey } from "@/features/agenda/appointment-time";
import { appointmentCustomerLabel, appointmentStatusLabel, cancelAppointmentMessage } from "@/features/agenda/appointment-labels";
import { cancelErrorMessage, useCancelAppointment } from "@/features/agenda/use-cancel-appointment";
import { cn } from "@/lib/utils";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const POLL_MS = 3e4;
const fieldClassName = "rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change focus:border-light-primary focus:ring-1 focus:ring-light-primary";
function isStatusFilter(value) {
	return value === "" || value === "PENDING" || value === "CONFIRMED" || value === "CANCELLED";
}
const STATUS_OPTIONS = [
	{
		value: "",
		label: "Todos"
	},
	{
		value: "PENDING",
		label: "Pendiente"
	},
	{
		value: "CONFIRMED",
		label: "Confirmada"
	},
	{
		value: "CANCELLED",
		label: "Cancelada"
	}
];
function statusBadgeClass(status) {
	if (status === "CONFIRMED") {
		return "bg-success-container text-on-success-container";
	}
	if (status === "PENDING") {
		return "bg-warning-container text-on-warning-container";
	}
	return "bg-light-surface-container-high text-light-on-surface-variant";
}
function isRateLimitedError(error) {
	return error instanceof ApiRequestError && (error.status === 429 || error.error.code === "RATE_LIMITED");
}
function bookErrorMessage(error) {
	if (!(error instanceof ApiRequestError)) {
		return "No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.";
	}
	if (error.error.code === "VALIDATION_ERROR") {
		return "El rango no es válido.";
	}
	if (error.error.code === "STAFF_NOT_FOUND") {
		return "Esa persona ya no está. Se quitó el filtro.";
	}
	if (error.error.code === "RATE_LIMITED") {
		return error.error.message || "Demasiadas consultas. Espera un momento.";
	}
	if (error.status >= 500) {
		return "No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.";
	}
	return "No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.";
}
function citaPhrase(count) {
	return count === 1 ? "1 cita" : `${count} citas`;
}
export function BookView({ timeZone, timeZoneReady, staff, rangeMode }) {
	const queryClient = useQueryClient();
	const [staffId, setStaffId] = useState("");
	const [status, setStatus] = useState("");
	const [staffNotice, setStaffNotice] = useState(null);
	const cancelMutation = useCancelAppointment();
	const today = timeZoneReady ? todayInTimeZone(timeZone) : "";
	const range = timeZoneReady ? rangeMode === "recent" ? recentBookRange(timeZone) : upcomingBookRange(timeZone) : null;
	const rangeAllowed = range ? isBookRangeAllowed(range.from, range.to) : false;
	const bookQuery = useQuery({
		queryKey: queryKeys.appointments.book(range?.from ?? "", range?.to ?? "", staffId, status),
		queryFn: () => listAppointmentBook({
			from: range?.from ?? "",
			to: range?.to ?? "",
			staffId: staffId || undefined,
			status: status || undefined
		}),
		enabled: timeZoneReady && rangeAllowed && range !== null,
		refetchInterval: (query) => isRateLimitedError(query.state.error) ? false : POLL_MS
	});
	const staffMissing = bookQuery.error instanceof ApiRequestError && bookQuery.error.error.code === "STAFF_NOT_FOUND" && staffId !== "";
	if (staffMissing) {
		setStaffId("");
		setStaffNotice("Esa persona ya no está. Se quitó el filtro.");
		void queryClient.invalidateQueries({ queryKey: queryKeys.staff.list() });
	}
	function handleCancel(item) {
		const customer = appointmentCustomerLabel(item.customer);
		const when = formatAppointmentWhen(item.startsAt, timeZone);
		const confirmed = window.confirm(cancelAppointmentMessage(customer, when));
		if (!confirmed) {
			return;
		}
		cancelMutation.mutate(item.id);
	}
	const appointments = bookQuery.data?.appointments ?? [];
	const groups = groupByWallDate(appointments, timeZone);
	const todayCount = appointments.filter((item) => wallDateKey(item.startsAt, timeZone) === today).length;
	const summary = `${citaPhrase(appointments.length)} en el rango · ${citaPhrase(todayCount)} hoy`;
	return /* @__PURE__ */ _jsxs("div", {
		className: "flex flex-col gap-gutter-md",
		children: [
			bookQuery.isSuccess ? /* @__PURE__ */ _jsx("p", {
				className: "font-body text-body-sm text-light-on-surface-variant tabular-nums",
				children: summary
			}) : null,
			/* @__PURE__ */ _jsxs("div", {
				className: "grid grid-cols-2 gap-gutter-sm md:gap-gutter-md lg:grid-cols-[220px_220px]",
				children: [/* @__PURE__ */ _jsxs("label", {
					className: "flex min-w-0 flex-col gap-1 md:gap-gutter-xs",
					children: [/* @__PURE__ */ _jsx("span", {
						className: "font-label text-label-sm text-light-on-surface md:text-label-md",
						children: "Persona"
					}), /* @__PURE__ */ _jsxs("select", {
						className: cn(fieldClassName, "w-full"),
						value: staffId,
						onChange: (event) => {
							setStaffNotice(null);
							setStaffId(event.target.value);
						},
						children: [/* @__PURE__ */ _jsx("option", {
							value: "",
							children: "Todas"
						}), staff.map((person) => /* @__PURE__ */ _jsx("option", {
							value: person.id,
							children: person.isActive ? person.name : `${person.name} (inactivo)`
						}, person.id))]
					})]
				}), /* @__PURE__ */ _jsxs("label", {
					className: "flex min-w-0 flex-col gap-1 md:gap-gutter-xs",
					children: [/* @__PURE__ */ _jsx("span", {
						className: "font-label text-label-sm text-light-on-surface md:text-label-md",
						children: "Estado"
					}), /* @__PURE__ */ _jsx("select", {
						className: cn(fieldClassName, "w-full"),
						value: status,
						onChange: (event) => {
							const value = event.target.value;
							if (isStatusFilter(value)) {
								setStaffNotice(null);
								setStatus(value);
							}
						},
						children: STATUS_OPTIONS.map((option) => /* @__PURE__ */ _jsx("option", {
							value: option.value,
							children: option.label
						}, option.value || "all"))
					})]
				})]
			}),
			staffNotice ? /* @__PURE__ */ _jsx("p", {
				className: "rounded border border-light-outline-variant bg-light-surface-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface",
				role: "status",
				children: staffNotice
			}) : null,
			cancelMutation.isError ? /* @__PURE__ */ _jsx("p", {
				className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container",
				role: "alert",
				children: cancelErrorMessage(cancelMutation.error)
			}) : null,
			!timeZoneReady ? /* @__PURE__ */ _jsx("p", {
				className: "font-body text-body-md text-light-on-surface-variant",
				children: "Cargando reservaciones…"
			}) : !rangeAllowed ? /* @__PURE__ */ _jsxs("p", {
				className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container",
				role: "alert",
				children: [
					"El máximo es ",
					MAX_BOOK_RANGE_DAYS,
					" días."
				]
			}) : bookQuery.isError ? /* @__PURE__ */ _jsx("p", {
				className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container",
				role: "alert",
				children: bookErrorMessage(bookQuery.error)
			}) : bookQuery.isLoading ? /* @__PURE__ */ _jsx("p", {
				className: "font-body text-body-md text-light-on-surface-variant",
				children: "Cargando reservaciones…"
			}) : appointments.length === 0 ? /* @__PURE__ */ _jsx("p", {
				className: "font-body text-body-md text-light-on-surface-variant",
				children: "No hay reservaciones en este rango."
			}) : /* @__PURE__ */ _jsx("div", {
				className: "flex flex-col gap-gutter-md",
				children: groups.map((group) => /* @__PURE__ */ _jsxs("section", {
					className: "flex flex-col gap-gutter-sm",
					children: [/* @__PURE__ */ _jsx("h3", {
						className: "font-title text-title-md text-light-on-surface",
						children: group.date ? formatDayHeading(group.date, today) : "Sin fecha"
					}), /* @__PURE__ */ _jsx("ul", {
						className: "flex flex-col gap-gutter-sm",
						children: group.items.map((item) => /* @__PURE__ */ _jsx(BookRow, {
							item,
							timeZone,
							cancelling: cancelMutation.isPending,
							onCancel: handleCancel
						}, item.id))
					})]
				}, group.date || "sin-fecha"))
			})
		]
	});
}
function BookRow({ item, timeZone, cancelling, onCancel }) {
	const cancelled = item.status === "CANCELLED";
	const timeLabel = `${formatClock(item.startsAt, timeZone)} – ${formatClock(item.endsAt, timeZone)}`;
	return /* @__PURE__ */ _jsxs("li", {
		className: cn("flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md md:flex-row md:items-center md:justify-between md:gap-gutter-md lg:gap-gutter-lg lg:p-gutter-lg", cancelled && "bg-light-surface-container"),
		children: [/* @__PURE__ */ _jsxs("div", {
			className: "flex min-w-0 flex-col gap-gutter-sm md:flex-row md:items-start md:gap-gutter-md lg:gap-gutter-lg",
			children: [/* @__PURE__ */ _jsxs("div", {
				className: "flex items-center justify-between gap-gutter-sm md:w-28 md:shrink-0 md:flex-col md:items-start md:gap-gutter-xs lg:w-32",
				children: [/* @__PURE__ */ _jsx("span", {
					className: cn("font-mono text-mono-sm text-light-on-surface tabular-nums", cancelled && "text-light-outline line-through"),
					children: timeLabel
				}), /* @__PURE__ */ _jsx("span", {
					className: cn("inline-flex items-center self-start rounded-full px-2 py-0.5 font-label text-label-sm whitespace-nowrap md:px-gutter-sm", statusBadgeClass(item.status)),
					children: appointmentStatusLabel(item.status)
				})]
			}), /* @__PURE__ */ _jsxs("div", {
				className: cn("flex min-w-0 flex-col gap-0.5", cancelled && "text-light-outline line-through"),
				children: [
					/* @__PURE__ */ _jsx("span", {
						className: "font-title text-title-md text-light-on-surface",
						children: appointmentCustomerLabel(item.customer)
					}),
					/* @__PURE__ */ _jsx("span", {
						className: "font-mono text-mono-sm text-light-on-surface-variant tabular-nums",
						children: item.customer.phoneNumber
					}),
					/* @__PURE__ */ _jsxs("span", {
						className: "font-body text-body-sm text-light-on-surface-variant",
						children: [
							item.service.name,
							" · ",
							item.staff.name
						]
					})
				]
			})]
		}), cancelled ? null : /* @__PURE__ */ _jsx("button", {
			type: "button",
			disabled: cancelling,
			onClick: () => onCancel(item),
			className: "w-full shrink-0 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 font-label text-label-md whitespace-nowrap text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container/40 disabled:opacity-60 md:w-auto md:px-gutter-sm lg:px-gutter-md",
			children: "Cancelar cita"
		})]
	});
}
