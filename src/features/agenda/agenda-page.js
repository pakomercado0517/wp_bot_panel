import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { listAppointments } from "@/api/appointments";
import { getBusiness } from "@/api/business";
import { ApiRequestError } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import { createStaff, deleteStaff, listStaff, updateStaff } from "@/api/staff";
import { getValidationFieldErrors } from "@/api/types";
import { BookView } from "@/features/agenda/book-view";
import { appointmentCustomerLabel, appointmentStatusLabel, cancelAppointmentMessage } from "@/features/agenda/appointment-labels";
import { FALLBACK_TIME_ZONE, formatAppointmentWhen, formatClock, todayInTimeZone } from "@/features/agenda/appointment-time";
import { staffNameDefaults, staffNameSchema } from "@/features/agenda/staff-schema";
import { cancelErrorMessage, useCancelAppointment } from "@/features/agenda/use-cancel-appointment";
import { cn } from "@/lib/utils";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
const POLL_MS = 3e4;
const fieldClassName = "w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive";
function isRateLimitedError(error) {
	return error instanceof ApiRequestError && (error.status === 429 || error.error.code === "RATE_LIMITED");
}
function staffErrorMessage(error) {
	if (!(error instanceof ApiRequestError)) {
		return "No se pudo completar la operación.";
	}
	switch (error.error.code) {
		case "STAFF_NOT_FOUND": return "Esa persona ya no existe.";
		case "STAFF_IN_USE": return "No se puede borrar: tiene citas asociadas.";
		case "VALIDATION_ERROR": return error.error.message || "Revisa el nombre.";
		case "RATE_LIMITED": return error.error.message || "Demasiadas consultas. Espera un momento.";
		default: return error.error.message || "Ocurrió un error.";
	}
}
function dayErrorMessage(error) {
	if (!(error instanceof ApiRequestError)) {
		return "No se pudo cargar la agenda.";
	}
	if (error.error.code === "VALIDATION_ERROR") {
		return "La fecha no es válida.";
	}
	if (error.error.code === "RATE_LIMITED") {
		return error.error.message || "Demasiadas consultas. Espera un momento.";
	}
	return error.error.message || "No se pudo cargar la agenda.";
}
function agendaColumns(staff, appointments) {
	const byStaff = new Map();
	for (const item of appointments) {
		const current = byStaff.get(item.staff.id) ?? [];
		current.push(item);
		byStaff.set(item.staff.id, current);
	}
	const columns = [];
	const seen = new Set();
	for (const person of staff) {
		const items = byStaff.get(person.id) ?? [];
		if (!person.isActive && items.length === 0) {
			continue;
		}
		columns.push({
			id: person.id,
			name: person.name,
			isActive: person.isActive,
			appointments: items
		});
		seen.add(person.id);
	}
	for (const [id, items] of byStaff) {
		if (seen.has(id) || items.length === 0) {
			continue;
		}
		const first = items[0];
		if (!first) {
			continue;
		}
		columns.push({
			id,
			name: first.staff.name,
			isActive: false,
			appointments: items
		});
	}
	return columns;
}
export function AgendaPage() {
	const queryClient = useQueryClient();
	const [pickedDate, setPickedDate] = useState(null);
	const [editingId, setEditingId] = useState(null);
	const [isFormOpen, setIsFormOpen] = useState(false);
	const [formError, setFormError] = useState(null);
	const [listError, setListError] = useState(null);
	const [view, setView] = useState("upcoming");
	const cancelMutation = useCancelAppointment();
	const businessQuery = useQuery({
		queryKey: queryKeys.business.detail(),
		queryFn: getBusiness
	});
	const timeZone = businessQuery.data?.timezone ?? FALLBACK_TIME_ZONE;
	const date = pickedDate ?? (businessQuery.isFetched ? todayInTimeZone(timeZone) : null);
	const staffQuery = useQuery({
		queryKey: queryKeys.staff.list(),
		queryFn: listStaff
	});
	const dayQuery = useQuery({
		queryKey: queryKeys.appointments.day(date ?? ""),
		queryFn: () => listAppointments(date ?? ""),
		enabled: view === "day" && date !== null,
		refetchInterval: (query) => isRateLimitedError(query.state.error) ? false : POLL_MS
	});
	const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
		resolver: zodResolver(staffNameSchema),
		defaultValues: staffNameDefaults
	});
	async function invalidateAgenda() {
		await Promise.all([queryClient.invalidateQueries({ queryKey: queryKeys.staff.list() }), queryClient.invalidateQueries({ queryKey: queryKeys.appointments.all })]);
	}
	const createMutation = useMutation({
		mutationFn: createStaff,
		onSuccess: async () => {
			setFormError(null);
			setIsFormOpen(false);
			setEditingId(null);
			reset(staffNameDefaults);
			await invalidateAgenda();
		},
		onError: (error) => {
			applyNameError(error);
			setFormError(staffErrorMessage(error));
		}
	});
	const renameMutation = useMutation({
		mutationFn: ({ id, name }) => updateStaff(id, { name }),
		onSuccess: async () => {
			setFormError(null);
			setIsFormOpen(false);
			setEditingId(null);
			reset(staffNameDefaults);
			await invalidateAgenda();
		},
		onError: (error) => {
			applyNameError(error);
			setFormError(staffErrorMessage(error));
		}
	});
	const activeMutation = useMutation({
		mutationFn: ({ id, isActive }) => updateStaff(id, { isActive }),
		onSuccess: async () => {
			setListError(null);
			await invalidateAgenda();
		},
		onError: (error) => {
			setListError(staffErrorMessage(error));
		}
	});
	const deleteMutation = useMutation({
		mutationFn: deleteStaff,
		onSuccess: async () => {
			setListError(null);
			await invalidateAgenda();
		},
		onError: (error) => {
			setListError(staffErrorMessage(error));
		}
	});
	function applyNameError(error) {
		if (!(error instanceof ApiRequestError)) {
			return;
		}
		const fieldErrors = getValidationFieldErrors(error.error);
		const message = fieldErrors.name;
		if (message) {
			setError("name", { message });
		}
	}
	function openCreate() {
		setEditingId(null);
		setFormError(null);
		reset(staffNameDefaults);
		setIsFormOpen(true);
	}
	function openEdit(person) {
		setEditingId(person.id);
		setFormError(null);
		reset({ name: person.name });
		setIsFormOpen(true);
	}
	function closeForm() {
		setIsFormOpen(false);
		setEditingId(null);
		setFormError(null);
		reset(staffNameDefaults);
	}
	function onSubmit(values) {
		setFormError(null);
		const name = values.name.trim();
		if (editingId) {
			renameMutation.mutate({
				id: editingId,
				name
			});
			return;
		}
		createMutation.mutate({ name });
	}
	function handleDelete(person) {
		const confirmed = window.confirm(`¿Eliminar a «${person.name}»? Esta acción no se puede deshacer.`);
		if (!confirmed) {
			return;
		}
		deleteMutation.mutate(person.id);
	}
	function refresh() {
		void queryClient.invalidateQueries({ queryKey: queryKeys.staff.list() });
		if (view === "day") {
			if (date) {
				void queryClient.invalidateQueries({ queryKey: queryKeys.appointments.day(date) });
			}
			return;
		}
		void queryClient.invalidateQueries({ queryKey: [...queryKeys.appointments.all, "book"] });
	}
	function handleCancelAppointment(item) {
		const customer = appointmentCustomerLabel(item.customer);
		const when = formatAppointmentWhen(item.startsAt, timeZone);
		const confirmed = window.confirm(cancelAppointmentMessage(customer, when));
		if (!confirmed) {
			return;
		}
		cancelMutation.mutate(item.id);
	}
	const staff = staffQuery.data ?? [];
	const appointments = dayQuery.data?.appointments ?? [];
	const columns = agendaColumns(staff, appointments);
	const saving = isSubmitting || createMutation.isPending || renameMutation.isPending;
	return /* @__PURE__ */ _jsx("div", {
		className: "flex min-h-0 flex-1 flex-col overflow-hidden",
		children: /* @__PURE__ */ _jsx("main", {
			className: "min-h-0 flex-1 overflow-y-auto bg-light-surface p-gutter-md md:p-gutter-lg lg:p-gutter-xl",
			children: /* @__PURE__ */ _jsxs("div", {
				className: "mx-auto flex max-w-3xl flex-col gap-gutter-lg lg:max-w-4xl lg:gap-gutter-xl",
				children: [
					/* @__PURE__ */ _jsxs("div", {
						className: "flex items-start justify-between gap-gutter-sm md:border-b md:border-light-outline-variant md:pb-gutter-md",
						children: [/* @__PURE__ */ _jsxs("div", {
							className: "flex min-w-0 flex-col gap-gutter-xs",
							children: [/* @__PURE__ */ _jsx("h1", {
								className: "font-headline text-headline-sm text-light-on-surface md:text-headline-md",
								children: "Agenda"
							}), /* @__PURE__ */ _jsx("p", {
								className: "font-body text-body-sm text-light-on-surface-variant md:text-body-md",
								children: "Quien atiende y las citas que llegan por WhatsApp."
							})]
						}), /* @__PURE__ */ _jsx("button", {
							type: "button",
							"aria-label": "Actualizar agenda",
							onClick: refresh,
							className: "inline-flex size-8 shrink-0 items-center justify-center rounded border border-light-outline-variant text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary md:size-9",
							children: /* @__PURE__ */ _jsx(RefreshCw, {
								className: "size-[18px] md:size-5",
								"aria-hidden": true
							})
						})]
					}),
					/* @__PURE__ */ _jsxs("section", {
						className: "flex flex-col gap-gutter-md",
						"aria-labelledby": "staff-heading",
						children: [
							/* @__PURE__ */ _jsxs("div", {
								className: "flex items-center justify-between gap-gutter-sm md:gap-gutter-md",
								children: [/* @__PURE__ */ _jsx("h2", {
									id: "staff-heading",
									className: "font-headline text-title-lg text-light-on-surface md:text-headline-sm",
									children: "Personal"
								}), /* @__PURE__ */ _jsxs("button", {
									type: "button",
									onClick: openCreate,
									className: "inline-flex items-center gap-1 rounded bg-light-primary px-gutter-sm py-1.5 font-label text-label-md text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container md:gap-gutter-xs md:px-gutter-md md:py-gutter-sm lg:text-label-lg",
									children: [/* @__PURE__ */ _jsx(Plus, {
										className: "size-4 md:size-[18px]",
										"aria-hidden": true
									}), "Agregar"]
								})]
							}),
							listError || staffQuery.isError ? /* @__PURE__ */ _jsx("p", {
								className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container",
								role: "alert",
								children: listError ?? (staffQuery.error instanceof ApiRequestError ? staffQuery.error.error.message : "No se pudo cargar el personal.")
							}) : null,
							isFormOpen ? /* @__PURE__ */ _jsxs("form", {
								className: "flex flex-wrap items-end gap-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg",
								onSubmit: (event) => {
									void handleSubmit(onSubmit)(event);
								},
								children: [
									/* @__PURE__ */ _jsxs("label", {
										className: "flex min-w-0 flex-1 flex-col gap-gutter-xs",
										children: [
											/* @__PURE__ */ _jsx("span", {
												className: "font-label text-label-md",
												children: editingId ? "Nuevo nombre" : "Nombre"
											}),
											/* @__PURE__ */ _jsx("input", {
												className: fieldClassName,
												"aria-invalid": Boolean(errors.name),
												autoComplete: "off",
												...register("name")
											}),
											errors.name ? /* @__PURE__ */ _jsx("span", {
												className: "font-body text-body-sm text-light-error",
												children: errors.name.message
											}) : null
										]
									}),
									formError ? /* @__PURE__ */ _jsx("p", {
										className: "basis-full font-body text-body-sm text-light-error",
										role: "alert",
										children: formError
									}) : null,
									/* @__PURE__ */ _jsxs("div", {
										className: "flex gap-gutter-sm",
										children: [/* @__PURE__ */ _jsx("button", {
											type: "submit",
											disabled: saving,
											className: "inline-flex items-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60",
											children: saving ? "Guardando…" : editingId ? "Guardar" : "Agregar"
										}), /* @__PURE__ */ _jsx("button", {
											type: "button",
											onClick: closeForm,
											className: "inline-flex items-center rounded border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container",
											children: "Cancelar"
										})]
									})
								]
							}) : null,
							staffQuery.isLoading ? /* @__PURE__ */ _jsx("p", {
								className: "font-body text-body-md text-light-on-surface-variant",
								children: "Cargando personal…"
							}) : staff.length === 0 ? /* @__PURE__ */ _jsx("p", {
								className: "font-body text-body-md text-light-on-surface-variant",
								children: "Aún no hay personal."
							}) : /* @__PURE__ */ _jsx("ul", {
								className: "divide-y divide-light-outline-variant overflow-hidden rounded-md border border-light-outline-variant bg-light-surface-container-lowest",
								children: staff.map((person) => /* @__PURE__ */ _jsxs("li", {
									className: "flex items-center justify-between gap-gutter-sm p-gutter-md md:gap-gutter-md lg:px-gutter-lg",
									children: [/* @__PURE__ */ _jsxs("div", {
										className: "flex min-w-0 flex-col gap-0.5",
										children: [/* @__PURE__ */ _jsxs("div", {
											className: "flex flex-wrap items-center gap-gutter-xs",
											children: [/* @__PURE__ */ _jsx("span", {
												className: "font-title text-title-md text-light-on-surface",
												children: person.name
											}), /* @__PURE__ */ _jsx(StaffActiveToggle, {
												person,
												pending: activeMutation.isPending,
												onToggle: () => activeMutation.mutate({
													id: person.id,
													isActive: !person.isActive
												}),
												className: "md:hidden"
											})]
										}), /* @__PURE__ */ _jsx("span", {
											className: "font-body text-body-sm text-light-on-surface-variant",
											children: person.isActive ? "Visible en el bot" : "Oculto en el bot. Sus citas se conservan."
										})]
									}), /* @__PURE__ */ _jsxs("div", {
										className: "flex shrink-0 items-center gap-gutter-xs lg:gap-gutter-sm",
										children: [
											/* @__PURE__ */ _jsx(StaffActiveToggle, {
												person,
												pending: activeMutation.isPending,
												onToggle: () => activeMutation.mutate({
													id: person.id,
													isActive: !person.isActive
												}),
												className: "hidden md:inline-flex"
											}),
											/* @__PURE__ */ _jsxs("button", {
												type: "button",
												"aria-label": `Editar ${person.name}`,
												onClick: () => openEdit(person),
												className: "inline-flex size-8 items-center justify-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low md:h-auto md:w-auto md:px-gutter-sm md:py-1.5",
												children: [/* @__PURE__ */ _jsx(Pencil, {
													className: "size-4",
													"aria-hidden": true
												}), /* @__PURE__ */ _jsx("span", {
													className: "hidden font-label text-label-md md:inline",
													children: "Editar"
												})]
											}),
											/* @__PURE__ */ _jsxs("button", {
												type: "button",
												"aria-label": `Borrar ${person.name}`,
												disabled: deleteMutation.isPending,
												onClick: () => handleDelete(person),
												className: "inline-flex size-8 items-center justify-center gap-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container/40 disabled:opacity-60 lg:h-auto lg:w-auto lg:px-gutter-sm lg:py-1.5",
												children: [/* @__PURE__ */ _jsx(Trash2, {
													className: "size-4",
													"aria-hidden": true
												}), /* @__PURE__ */ _jsx("span", {
													className: "hidden font-label text-label-md lg:inline",
													children: "Borrar"
												})]
											})
										]
									})]
								}, person.id))
							})
						]
					}),
					/* @__PURE__ */ _jsxs("section", {
						className: "flex flex-col gap-gutter-md",
						"aria-labelledby": view === "day" ? "day-heading" : "book-heading",
						children: [/* @__PURE__ */ _jsxs("div", {
							className: "flex flex-col gap-gutter-sm md:flex-row md:flex-wrap md:items-center md:justify-between",
							children: [/* @__PURE__ */ _jsx("h2", {
								id: view === "day" ? "day-heading" : "book-heading",
								className: "font-headline text-title-lg text-light-on-surface md:text-headline-sm",
								children: view === "day" ? "Citas del día" : view === "recent" ? "Citas recientes" : "Próximas citas"
							}), /* @__PURE__ */ _jsxs("div", {
								className: "grid grid-cols-3 rounded border border-light-outline-variant bg-light-surface-container p-1 md:inline-flex",
								role: "tablist",
								"aria-label": "Vista de citas",
								children: [
									/* @__PURE__ */ _jsx(ViewTab, {
										selected: view === "upcoming",
										label: "Próximas",
										onClick: () => setView("upcoming")
									}),
									/* @__PURE__ */ _jsx(ViewTab, {
										selected: view === "day",
										label: "Día",
										onClick: () => setView("day")
									}),
									/* @__PURE__ */ _jsx(ViewTab, {
										selected: view === "recent",
										label: "Recientes",
										onClick: () => setView("recent")
									})
								]
							})]
						}), view === "day" ? /* @__PURE__ */ _jsx(DayAppointments, {
							date,
							timeZone,
							columns,
							isLoading: date === null || dayQuery.isLoading,
							isError: dayQuery.isError,
							errorMessage: dayQuery.isError ? dayErrorMessage(dayQuery.error) : null,
							cancelError: cancelMutation.isError ? cancelErrorMessage(cancelMutation.error) : null,
							cancelling: cancelMutation.isPending,
							onDateChange: setPickedDate,
							onCancel: handleCancelAppointment
						}) : /* @__PURE__ */ _jsx(BookView, {
							timeZone,
							timeZoneReady: businessQuery.isFetched,
							staff,
							rangeMode: view === "recent" ? "recent" : "upcoming"
						})]
					})
				]
			})
		})
	});
}
function ViewTab({ selected, label, onClick }) {
	return /* @__PURE__ */ _jsx("button", {
		type: "button",
		role: "tab",
		"aria-selected": selected,
		onClick,
		className: cn("rounded px-gutter-sm py-1 font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change md:px-gutter-md", selected ? "bg-light-primary text-light-on-primary" : "text-light-on-surface-variant hover:text-light-on-surface"),
		children: label
	});
}
function StaffActiveToggle({ person, pending, onToggle, className }) {
	return /* @__PURE__ */ _jsx("button", {
		type: "button",
		role: "switch",
		"aria-checked": person.isActive,
		disabled: pending,
		onClick: onToggle,
		className: cn("inline-flex items-center rounded-full px-2 py-0.5 font-label text-label-sm whitespace-nowrap transition-colors duration-state-change ease-state-change disabled:opacity-60 md:px-gutter-sm", person.isActive ? "bg-success-container text-on-success-container" : "bg-light-surface-container-high text-light-on-surface-variant", className),
		children: person.isActive ? "Activo" : "Inactivo"
	});
}
function DayAppointments({ date, timeZone, columns, isLoading, isError, errorMessage, cancelError, cancelling, onDateChange, onCancel }) {
	return /* @__PURE__ */ _jsxs("div", {
		className: "flex flex-col gap-gutter-md",
		children: [
			/* @__PURE__ */ _jsxs("label", {
				className: "flex w-full flex-col gap-gutter-xs sm:w-56",
				children: [/* @__PURE__ */ _jsx("span", {
					className: "font-label text-label-sm text-light-on-surface md:text-label-md",
					children: "Fecha"
				}), /* @__PURE__ */ _jsx("input", {
					type: "date",
					value: date ?? "",
					onChange: (event) => onDateChange(event.target.value),
					className: fieldClassName
				})]
			}),
			cancelError ? /* @__PURE__ */ _jsx("p", {
				className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container",
				role: "alert",
				children: cancelError
			}) : null,
			isError && errorMessage ? /* @__PURE__ */ _jsx("p", {
				className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container",
				role: "alert",
				children: errorMessage
			}) : null,
			isLoading ? /* @__PURE__ */ _jsx("p", {
				className: "font-body text-body-md text-light-on-surface-variant",
				children: "Cargando citas…"
			}) : columns.length === 0 ? /* @__PURE__ */ _jsx("p", {
				className: "font-body text-body-md text-light-on-surface-variant",
				children: "No hay personal activo ni citas este día."
			}) : /* @__PURE__ */ _jsx("div", {
				className: "flex gap-gutter-md overflow-x-auto pb-gutter-sm",
				children: columns.map((column) => /* @__PURE__ */ _jsxs("article", {
					className: "flex w-72 shrink-0 flex-col gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md",
					children: [/* @__PURE__ */ _jsxs("header", { children: [/* @__PURE__ */ _jsx("h3", {
						className: "font-title text-title-md text-light-on-surface",
						children: column.name
					}), !column.isActive ? /* @__PURE__ */ _jsx("p", {
						className: "font-body text-body-sm text-light-on-surface-variant",
						children: "Inactivo en el bot"
					}) : null] }), column.appointments.length === 0 ? /* @__PURE__ */ _jsx("p", {
						className: "font-body text-body-sm text-light-on-surface-variant",
						children: "Sin citas"
					}) : /* @__PURE__ */ _jsx("ul", {
						className: "flex flex-col gap-gutter-sm",
						children: column.appointments.map((item) => {
							const cancelled = item.status === "CANCELLED";
							return /* @__PURE__ */ _jsxs("li", {
								className: cn("flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-sm", cancelled && "bg-light-surface-container"),
								children: [
									/* @__PURE__ */ _jsxs("div", {
										className: "flex items-center justify-between gap-gutter-sm",
										children: [/* @__PURE__ */ _jsxs("p", {
											className: cn("font-mono text-mono-sm text-light-on-surface tabular-nums", cancelled && "text-light-outline line-through"),
											children: [
												formatClock(item.startsAt, timeZone),
												" – ",
												formatClock(item.endsAt, timeZone)
											]
										}), /* @__PURE__ */ _jsx("span", {
											className: cn("inline-flex rounded-full px-2 py-0.5 font-label text-label-sm whitespace-nowrap", item.status === "CONFIRMED" ? "bg-success-container text-on-success-container" : item.status === "PENDING" ? "bg-warning-container text-on-warning-container" : "bg-light-surface-container-high text-light-on-surface-variant"),
											children: appointmentStatusLabel(item.status)
										})]
									}),
									/* @__PURE__ */ _jsxs("div", {
										className: cn("flex flex-col gap-0.5", cancelled && "text-light-outline line-through"),
										children: [
											/* @__PURE__ */ _jsx("p", {
												className: "font-title text-title-md text-light-on-surface",
												children: item.customer.name ?? "Sin nombre"
											}),
											/* @__PURE__ */ _jsx("p", {
												className: "font-mono text-mono-sm text-light-on-surface-variant tabular-nums",
												children: item.customer.phoneNumber
											}),
											/* @__PURE__ */ _jsx("p", {
												className: "font-body text-body-sm text-light-on-surface-variant",
												children: item.service.name
											})
										]
									}),
									cancelled ? null : /* @__PURE__ */ _jsx("button", {
										type: "button",
										disabled: cancelling,
										onClick: () => onCancel(item),
										className: "w-full rounded border border-light-outline-variant py-1.5 font-label text-label-md text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container/40 disabled:opacity-60",
										children: "Cancelar cita"
									})
								]
							}, item.id);
						})
					})]
				}, column.id))
			})
		]
	});
}
