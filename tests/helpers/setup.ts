// Nạp .env cho test có database (nếu có). CI không có DATABASE_URL thì các test đó tự bỏ qua.
import "dotenv/config"
