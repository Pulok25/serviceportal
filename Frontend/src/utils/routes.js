export function roleHomePath(role) {
  if (role === "technician") return "/tech";
  if (role === "ac_manager" || role === "generator_manager") return "/manager";
  if (role === "owner") return "/owner";
  if (role === "super_admin") return "/admin";
  return "/dashboard";
}

/** Where a "Book a Service" call-to-action should lead for the current visitor. */
export function bookingPath(user) {
  if (!user) return "/register";
  if (user.role === "customer") return "/dashboard/book";
  return roleHomePath(user.role);
}
