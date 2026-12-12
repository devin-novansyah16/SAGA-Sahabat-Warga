"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const auth_1 = __importDefault(require("./routes/auth"));
const admin_1 = __importDefault(require("./routes/admin"));
const warga_1 = __importDefault(require("./routes/warga"));
const regional_1 = __importDefault(require("./routes/regional"));
const facilities_1 = __importDefault(require("./routes/facilities"));
const community_1 = __importDefault(require("./routes/community"));
const public_1 = __importDefault(require("./routes/public"));
const uploads_1 = __importDefault(require("./routes/uploads"));
const culinaryChatbot_1 = __importDefault(require("./routes/culinaryChatbot"));
const path_1 = __importDefault(require("path"));
const app = (0, express_1.default)();
const PORT = Number(process.env.PORT || 3001);
const origins = [process.env.FRONTEND_URL, process.env.SUPERADMIN_URL].filter(Boolean);
app.use((0, cors_1.default)({
    origin: origins
}));
app.use(express_1.default.json());
app.use('/uploads', express_1.default.static(path_1.default.resolve(process.cwd(), 'uploads')));
app.use('/auth', auth_1.default);
app.use('/admin', admin_1.default);
app.use('/warga', warga_1.default);
app.use('/regional', regional_1.default);
app.use('/facilities', facilities_1.default);
app.use('/community', community_1.default);
app.use('/public', public_1.default);
app.use('/uploads', uploads_1.default);
app.use('/recommendations', culinaryChatbot_1.default);
app.get('/', (req, res) => {
    res.send('Saga Backend API');
});
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
//# sourceMappingURL=app.js.map