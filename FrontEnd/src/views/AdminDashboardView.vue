<script setup lang="ts">
import { ref } from "vue";
import {
    BookOpen,
    Clock,
    BookCheck,
    AlertCircle,
    Check,
    X,
    TrendingUp,
    ArrowUpRight,
} from "@lucide/vue";

// Shadcn-vue components
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// --- INTERFACES ---
interface KpiStats {
    totalBooks: number;
    availableCopies: number;
    pendingRequests: number;
    activeBorrows: number;
    overdueBooks: number;
}

interface PendingRequest {
    _id: string;
    readerName: string;
    readerCode: string;
    bookTitle: string;
    requestedAt: string;
    expiresIn: string;
}

interface TopBook {
    _id: string;
    title: string;
    author: string;
    coverUrl?: string;
    borrowCount: number;
    availableStock: number;
}

// --- MOCK DATA (Thay thế bằng API call từ backend của bạn) ---
const kpiStats = ref<KpiStats>({
    totalBooks: 1240,
    availableCopies: 985,
    pendingRequests: 14,
    activeBorrows: 238,
    overdueBooks: 17,
});

const pendingRequests = ref<PendingRequest[]>([
    {
        _id: "PM001",
        readerName: "Nguyễn Văn An",
        readerCode: "DG202601",
        bookTitle: "Clean Code - Mã Sạch",
        requestedAt: "10 phút trước",
        expiresIn: "23h 50m",
    },
    {
        _id: "PM002",
        readerName: "Trần Thị Bích",
        readerCode: "DG202614",
        bookTitle: "Designing Data-Intensive Applications",
        requestedAt: "35 phút trước",
        expiresIn: "23h 25m",
    },
    {
        _id: "PM003",
        readerName: "Lê Hoàng Nam",
        readerCode: "DG202608",
        bookTitle: "Nhà Giả Kim",
        requestedAt: "2 giờ trước",
        expiresIn: "22h 00m",
    },
    {
        _id: "PM004",
        readerName: "Phạm Minh Thư",
        readerCode: "DG202622",
        bookTitle: "Đắc Nhân Tâm",
        requestedAt: "5 giờ trước",
        expiresIn: "19h 00m",
    },
    {
        _id: "PM005",
        readerName: "Võ Quốc Khánh",
        readerCode: "DG202619",
        bookTitle: "Lập Trình TypeScript Thực Chiến",
        requestedAt: "21 giờ trước",
        expiresIn: "03h 00m",
    },
]);

const topBooks = ref<TopBook[]>([
    {
        _id: "S001",
        title: "Clean Code - Mã Sạch",
        author: "Robert C. Martin",
        borrowCount: 142,
        availableStock: 3,
    },
    {
        _id: "S002",
        title: "Designing Data-Intensive Applications",
        author: "Martin Kleppmann",
        borrowCount: 118,
        availableStock: 0,
    },
    {
        _id: "S003",
        title: "Lập Trình TypeScript Thực Chiến",
        author: "Boris Cherny",
        borrowCount: 96,
        availableStock: 5,
    },
    {
        _id: "S004",
        title: "Nhà Giả Kim",
        author: "Paulo Coelho",
        borrowCount: 89,
        availableStock: 8,
    },
    {
        _id: "S005",
        title: "Tư Duy Nhanh Và Chậm",
        author: "Daniel Kahneman",
        borrowCount: 74,
        availableStock: 2,
    },
]);

// --- HANDLERS ---
const handleApprove = (id: string) => {
    console.log("Duyệt phiếu mượn:", id);
    // Gọi API PUT /api/theodoimuonsach/approve/:id
};

const handleReject = (id: string) => {
    console.log("Từ chối phiếu mượn:", id);
    // Gọi API PUT /api/theodoimuonsach/reject/:id
};
</script>

<template>
    <div class="space-y-6 px-6">
        <!-- Header -->
        <div class="flex items-center justify-between">
            <div>
                <h1 class="text-2xl font-semibold tracking-tight">Tổng quan hệ thống</h1>
                <p class="text-sm text-muted-foreground">
                    Theo dõi tình hình mượn trả sách và xử lý các yêu cầu mới nhất.
                </p>
            </div>
        </div>

        <!-- HÀNG 1: 4 THẺ KPI -->
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <!-- KPI 1: Tổng đầu sách -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Tổng số sách</CardTitle>
                    <BookOpen class="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold">
                        {{ kpiStats.totalBooks.toLocaleString() }}
                    </div>
                    <p class="text-xs text-muted-foreground">
                        Còn
                        <span class="font-medium text-foreground">{{
                            kpiStats.availableCopies
                        }}</span>
                        bản có sẵn trên kệ
                    </p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/books" class="gap-1"> Xem tất cả </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>

            <!-- KPI 2: Chờ duyệt -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Yêu cầu chờ duyệt</CardTitle>
                    <Clock class="h-4 w-4 text-amber-500" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold text-amber-600">
                        {{ kpiStats.pendingRequests }}
                    </div>
                    <p class="text-xs text-muted-foreground">Tự động hủy nếu quá hạn giữ chỗ 24h</p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/borrows?TinhTrang=DangChoDuyet" class="gap-1">
                            Xem tất cả
                        </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>

            <!-- KPI 3: Đang được mượn -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Sách đang cho mượn</CardTitle>
                    <BookCheck class="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold">{{ kpiStats.activeBorrows }}</div>
                    <p class="text-xs text-muted-foreground">Phiếu mượn đang trong thời hạn</p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/borrows?TinhTrang=DangMuon" class="gap-1">
                            Xem tất cả
                        </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>

            <!-- KPI 4: Quá hạn trả -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Sách quá hạn trả</CardTitle>
                    <AlertCircle class="h-4 w-4 text-destructive" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold text-destructive">
                        {{ kpiStats.overdueBooks }}
                    </div>
                    <p class="text-xs text-muted-foreground">Cần liên hệ đọc giả để thu hồi</p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/borrows?TinhTrang=DangMuonQuaThoiHan" class="gap-1">
                            Xem tất cả
                        </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>
        </div>

        <!-- HÀNG 2: 2 CỘT (TOP 5 CHỜ DUYỆT & TOP 5 SÁCH MƯỢN NHIỀU) -->
        <div class="grid gap-6 lg:grid-cols-12">
            <!-- Cột trái (7 phần): Top 5 yêu cầu mượn đang chờ duyệt -->
            <Card class="lg:col-span-7">
                <CardHeader class="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Yêu cầu mượn chờ duyệt</CardTitle>
                        <CardDescription>
                            5 phiếu đăng ký mượn sách mới nhất cần xác nhận
                        </CardDescription>
                    </div>
                    <Button variant="outline" size="sm" as-child>
                        <router-link to="/staff/borrows?TinhTrang=DangChoDuyet" class="gap-1">
                            Xem tất cả
                            <ArrowUpRight class="h-3.5 w-3.5" />
                        </router-link>
                    </Button>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Đọc giả</TableHead>
                                <TableHead>Tên sách</TableHead>
                                <TableHead>Hết hạn giữ</TableHead>
                                <TableHead class="text-right">Thao tác</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow v-for="req in pendingRequests" :key="req._id">
                                <TableCell>
                                    <div class="font-medium">{{ req.readerName }}</div>
                                    <div class="text-xs text-muted-foreground">
                                        {{ req.readerCode }} • {{ req.requestedAt }}
                                    </div>
                                </TableCell>
                                <TableCell
                                    class="max-w-[200px] truncate font-medium"
                                    :title="req.bookTitle"
                                >
                                    {{ req.bookTitle }}
                                </TableCell>
                                <TableCell>
                                    <Badge
                                        :variant="
                                            req.expiresIn.startsWith('03')
                                                ? 'destructive'
                                                : 'secondary'
                                        "
                                        class="font-mono text-xs"
                                    >
                                        {{ req.expiresIn }}
                                    </Badge>
                                </TableCell>
                                <TableCell class="text-right">
                                    <div class="flex justify-end gap-1.5">
                                        <Button
                                            size="icon"
                                            variant="outline"
                                            class="h-8 w-8 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                                            title="Duyệt yêu cầu"
                                            @click="handleApprove(req._id)"
                                        >
                                            <Check class="h-4 w-4" />
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="outline"
                                            class="h-8 w-8 text-destructive hover:bg-destructive/10"
                                            title="Từ chối"
                                            @click="handleReject(req._id)"
                                        >
                                            <X class="h-4 w-4" />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>

                            <TableRow v-if="pendingRequests.length === 0">
                                <TableCell
                                    colspan="4"
                                    class="h-24 text-center text-muted-foreground"
                                >
                                    Không có yêu cầu nào đang chờ duyệt.
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <!-- Cột phải (5 phần): Top 5 sách có nhu cầu mượn nhiều nhất -->
            <Card class="lg:col-span-5">
                <CardHeader class="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle class="flex items-center gap-2">
                            Top sách mượn nhiều nhất
                            <TrendingUp class="h-4 w-4 text-primary" />
                        </CardTitle>
                        <CardDescription>
                            Xếp hạng dựa trên tổng số lượt đăng ký mượn
                        </CardDescription>
                    </div>
                    <Button variant="ghost" size="sm" as-child>
                        <router-link to="/admin/books">Kho sách</router-link>
                    </Button>
                </CardHeader>
                <CardContent>
                    <div class="space-y-5">
                        <div
                            v-for="(book, index) in topBooks"
                            :key="book._id"
                            class="flex items-center justify-between gap-4"
                        >
                            <div class="flex items-center gap-3 min-w-0">
                                <!-- Huy hiệu thứ hạng 1-5 -->
                                <div
                                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                                    :class="[
                                        index === 0
                                            ? 'bg-amber-100 text-amber-700'
                                            : index === 1
                                              ? 'bg-slate-200 text-slate-700'
                                              : index === 2
                                                ? 'bg-orange-100 text-orange-700'
                                                : 'bg-muted text-muted-foreground',
                                    ]"
                                >
                                    #{{ index + 1 }}
                                </div>

                                <!-- Ảnh bìa thu nhỏ -->
                                <Avatar class="h-10 w-8 rounded-sm border">
                                    <AvatarImage
                                        :src="book.coverUrl || ''"
                                        :alt="book.title"
                                        class="object-cover"
                                    />
                                    <AvatarFallback class="rounded-sm text-[10px]"
                                        >BOOK</AvatarFallback
                                    >
                                </Avatar>

                                <!-- Tên sách & Tác giả -->
                                <div class="min-w-0">
                                    <p
                                        class="truncate text-sm font-medium leading-none"
                                        :title="book.title"
                                    >
                                        {{ book.title }}
                                    </p>
                                    <p class="mt-1 truncate text-xs text-muted-foreground">
                                        {{ book.author }}
                                    </p>
                                </div>
                            </div>

                            <!-- Số lượt mượn & Trạng thái kho -->
                            <div class="shrink-0 text-right">
                                <div class="text-sm font-semibold">{{ book.borrowCount }} lượt</div>
                                <div class="mt-0.5">
                                    <span
                                        v-if="book.availableStock > 0"
                                        class="text-[11px] text-emerald-600 font-medium"
                                    >
                                        Còn {{ book.availableStock }} cuốn
                                    </span>
                                    <span v-else class="text-[11px] text-destructive font-medium">
                                        Hết sách
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    </div>
</template>
