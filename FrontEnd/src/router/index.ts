import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import type { UserRole } from "@/types";
import StaffLayout from "@/components/common/StaffLayout.vue";

const routes: RouteRecordRaw[] = [
    {
        path: "/",
        redirect: "/books",
    },
    {
        path: "/login",
        name: "Login",
        component: () => import("@/views/LoginView.vue"),
        meta: { guestOnly: true },
    },
    {
        path: "/register",
        name: "Register",
        component: () => import("@/views/RegisterView.vue"),
        meta: { guestOnly: true },
    },
    {
        path: "/books",
        name: "BookCatalog",
        component: () => import("@/views/BookCatalogView.vue"),
    },
    {
        path: "/my-borrows",
        name: "MyBorrows",
        component: () => import("@/views/MyBorrowsView.vue"),
        meta: { requiresAuth: true, roles: ["docgia"] as UserRole[] },
    },
    {
        path: "/profile",
        name: "Profile",
        component: () => import("@/views/ProfileView.vue"),
        meta: { requiresAuth: true, roles: ["docgia"] as UserRole[] },
    },
    {
        path: "/staff",
        component: StaffLayout,
        meta: { requiresAuth: true, roles: ["nhanvien"] as UserRole[] },
        children: [
            { path: "", redirect: "/staff/dashboard" },
            {
                path: "dashboard",
                name: "admin-dashboard",
                component: () => import("@/views/AdminDashboardView.vue"),
            },
            {
                path: "books",
                name: "StaffBooks",
                component: () => import("@/views/StaffBooksView.vue"),
            },
            {
                path: "publishers",
                name: "StaffPublishers",
                component: () => import("@/views/StaffPublishersView.vue"),
            },
            {
                path: "readers",
                name: "StaffReaders",
                component: () => import("@/views/StaffReadersView.vue"),
            },
            {
                path: "employees",
                name: "StaffEmployees",
                component: () => import("@/views/StaffEmployeesView.vue"),
            },
            {
                path: "borrows",
                name: "StaffBorrows",
                component: () => import("@/views/StaffBorrowsView.vue"),
            },
        ],
    },
    {
        path: "/forbidden",
        name: "Forbidden",
        component: () => import("@/views/ForbiddenView.vue"),
    },
    {
        path: "/:pathMatch(.*)*",
        name: "NotFound",
        component: () => import("@/views/NotFoundView.vue"),
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

router.beforeEach((to) => {
    const authStore = useAuthStore();
    const requiresAuth = Boolean(to.meta.requiresAuth);
    const guestOnly = Boolean(to.meta.guestOnly);
    const allowedRoles = to.meta.roles as UserRole[] | undefined;

    if (guestOnly && authStore.isAuthenticated) {
        return authStore.isStaff ? "/staff/books" : "/books";
    }

    if (requiresAuth && !authStore.isAuthenticated) {
        return "/login";
    }

    if (allowedRoles && authStore.role && !allowedRoles.includes(authStore.role)) {
        return "/forbidden";
    }

    return true;
});

export default router;
