import { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';

// --- КОМПОНЕНТ ВХОДА/РЕГИСТРАЦИИ ---
function AuthForm() {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [fullName, setFullName] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ text: '', type: '' });

    const handleAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setMessage({ text: '', type: '' });

        try {
            if (isLogin) {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
            } else {
                const { error } = await supabase.auth.signUp({
                    email,
                    password,
                    options: { data: { full_name: fullName } }
                });
                if (error) throw error;
                setMessage({ text: 'Регистрация успешна! Теперь войдите.', type: 'success' });
                setIsLogin(true);
            }
        } catch (error: any) {
            setMessage({ text: error.message || 'Произошла ошибка', type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#121212] flex items-center justify-center p-4 font-sans text-gray-200">
            <div className="w-full max-w-md bg-[#1e1e1e] rounded-2xl shadow-2xl p-8 border border-[#2a2a2a]">
                <div className="text-center mb-8">
                    <h1 className="text-3xl font-bold text-white tracking-tight">
                        AutoDesk <span className="text-red-600">CRM</span>
                    </h1>
                    <p className="text-gray-400 mt-2 text-sm">
                        {isLogin ? 'Войдите в свой аккаунт' : 'Создайте новый аккаунт'}
                    </p>
                </div>

                {message.text && (
                    <div className={`p-3 rounded-lg mb-4 text-sm ${
                        message.type === 'error' ? 'bg-red-900/30 text-red-400 border border-red-900' : 'bg-green-900/30 text-green-400 border border-green-900'
                    }`}>
                        {message.text}
                    </div>
                )}

                <form onSubmit={handleAuth} className="space-y-5">
                    {!isLogin && (
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-1">Имя и Фамилия</label>
                            <input
                                type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)}
                                className="w-full bg-[#121212] border border-[#333] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-600 transition-colors"
                                placeholder="Иван Иванов"
                            />
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1">Email</label>
                        <input
                            type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                            className="w-full bg-[#121212] border border-[#333] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-600 transition-colors"
                            placeholder="admin@autodesk.ru"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1">Пароль</label>
                        <input
                            type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-[#121212] border border-[#333] rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-600 transition-colors"
                            placeholder="••••••••"
                        />
                    </div>
                    <button type="submit" disabled={loading} className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-lg transition-colors disabled:opacity-50 mt-2">
                        {loading ? 'Загрузка...' : isLogin ? 'Войти' : 'Зарегистрироваться'}
                    </button>
                </form>

                <div className="mt-6 text-center text-sm text-gray-400">
                    {isLogin ? 'Нет аккаунта? ' : 'Уже есть аккаунт? '}
                    <button onClick={() => { setIsLogin(!isLogin); setMessage({ text: '', type: '' }); }} className="text-red-500 hover:text-red-400 font-medium transition-colors">
                        {isLogin ? 'Зарегистрироваться' : 'Войти'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// --- ГЛАВНЫЙ КОМПОНЕНТ (ЛИЧНЫЙ КАБИНЕТ) ---
export default function App() {
    const [session, setSession] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const [services, setServices] = useState<any[]>([]);
    const [requests, setRequests] = useState<any[]>([]);
    const [description, setDescription] = useState('');
    const [carModel, setCarModel] = useState('');
    const [selectedService, setSelectedService] = useState('');
    const [requestMessage, setRequestMessage] = useState({ text: '', type: '' });

    const fetchRequests = async (userId: string) => {
        const { data, error } = await supabase
            .from('requests')
            .select('*, services(name)')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (!error && data) setRequests(data);
    };

    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            setLoading(false);
            if (session) fetchRequests(session.user.id);
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session);
            if (session) fetchRequests(session.user.id);
        });

        return () => subscription.unsubscribe();
    }, []);

    useEffect(() => {
        if (session) {
            supabase.from('services').select('*').then(({ data, error }) => {
                if (!error && data) setServices(data);
            });
        }
    }, [session]);

    const handleLogout = async () => {
        await supabase.auth.signOut();
    };

    const handleCreateRequest = async (e: React.FormEvent) => {
        e.preventDefault();
        setRequestMessage({ text: '', type: '' });

        if (!selectedService) {
            setRequestMessage({ text: 'Выберите услугу', type: 'error' });
            return;
        }

        const { error } = await supabase.from('requests').insert({
            user_id: session.user.id,
            service_id: selectedService,
            car_model: carModel,
            description: description,
            status: 'new'
        });

        if (error) {
            setRequestMessage({ text: error.message, type: 'error' });
        } else {
            setRequestMessage({ text: 'Заявка успешно создана!', type: 'success' });
            setDescription('');
            setCarModel('');
            setSelectedService('');
            fetchRequests(session.user.id);
        }
    };

    if (loading) return <div className="min-h-screen bg-[#121212] text-white flex items-center justify-center">Загрузка...</div>;
    if (!session) return <AuthForm />;

    return (
        <div className="min-h-screen bg-[#121212] text-gray-200 font-sans pb-12">
            {/* Шапка */}
            <header className="bg-[#1e1e1e] border-b border-[#2a2a2a] p-4 sticky top-0 z-10 shadow-lg">
                <div className="max-w-6xl mx-auto flex justify-between items-center">
                    <h1 className="text-xl font-bold text-white tracking-tight">AutoDesk <span className="text-red-600">CRM</span></h1>
                    <div className="flex items-center gap-4">
                        <span className="text-sm text-gray-400 hidden sm:block">{session.user.email}</span>
                        <button onClick={handleLogout} className="text-sm bg-[#2a2a2a] hover:bg-red-600 px-4 py-2 rounded-lg transition-colors border border-[#333]">
                            Выйти
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 mt-8">

                {/* Блок приветствия и услуг */}
                <div className="mb-10 text-center">
                    <h2 className="text-3xl font-bold text-white mb-2">Премиальный уход за вашим авто</h2>
                    <p className="text-gray-400">Выберите услугу и оставьте заявку. Мы свяжемся с вами.</p>
                </div>

                {/* Карточки услуг */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                    {services.map((srv) => (
                        <div key={srv.id} className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl p-6 hover:border-red-600/50 transition-colors group">
                            <h3 className="text-lg font-bold text-white mb-2 group-hover:text-red-500 transition-colors">{srv.name}</h3>
                            <p className="text-sm text-gray-400 mb-4 h-10 line-clamp-2">{srv.description || 'Описание услуги...'}</p>
                            <div className="flex justify-between items-center mt-4 border-t border-[#2a2a2a] pt-4">
                                <span className="text-red-500 font-bold">{srv.price_from ? `от ${srv.price_from} ₽` : 'По запросу'}</span>
                                <button
                                    onClick={() => setSelectedService(srv.id)}
                                    className="text-xs bg-[#2a2a2a] hover:bg-red-600 text-white px-3 py-1.5 rounded transition-colors"
                                >
                                    Выбрать
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Форма создания заявки */}
                <div className="bg-[#1e1e1e] rounded-2xl border border-[#2a2a2a] p-8 shadow-xl mb-12">
                    <h3 className="text-xl font-bold text-white mb-6 border-b border-[#2a2a2a] pb-4">Оформление заявки</h3>

                    {requestMessage.text && (
                        <div className={`p-4 rounded-lg mb-6 text-sm ${
                            requestMessage.type === 'error' ? 'bg-red-900/30 text-red-400 border border-red-900' : 'bg-green-900/30 text-green-400 border border-green-900'
                        }`}>
                            {requestMessage.text}
                        </div>
                    )}

                    <form onSubmit={handleCreateRequest} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-2">Выберите услугу</label>
                                <select
                                    value={selectedService}
                                    onChange={(e) => setSelectedService(e.target.value)}
                                    className="w-full bg-[#121212] border border-[#333] rounded-lg px-4 py-3.5 text-white focus:outline-none focus:border-red-600 transition-colors appearance-none"
                                >
                                    <option value="">-- Выберите из списка --</option>
                                    {services.map((srv) => (
                                        <option key={srv.id} value={srv.id}>{srv.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-2">Модель автомобиля</label>
                                <input
                                    type="text"
                                    value={carModel}
                                    onChange={(e) => setCarModel(e.target.value)}
                                    required
                                    className="w-full bg-[#121212] border border-[#333] rounded-lg px-4 py-3.5 text-white focus:outline-none focus:border-red-600 transition-colors"
                                    placeholder="Например: Haval Jolion"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">Описание проблемы или пожелания</label>
                            <textarea
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                required
                                rows={4}
                                className="w-full bg-[#121212] border border-[#333] rounded-lg px-4 py-3.5 text-white focus:outline-none focus:border-red-600 transition-colors resize-none"
                                placeholder="Опишите, что нужно сделать..."
                            />
                        </div>
                        <button type="submit" className="bg-red-600 hover:bg-red-700 text-white font-bold py-4 px-8 rounded-lg transition-colors shadow-lg shadow-red-900/20">
                            Отправить заявку
                        </button>
                    </form>
                </div>

                {/* История заявок */}
                <div>
                    <h3 className="text-2xl font-bold text-white mb-6">Ваши заявки</h3>

                    {requests.length === 0 ? (
                        <div className="bg-[#1e1e1e] rounded-xl border border-[#2a2a2a] p-8 text-center text-gray-500">
                            У вас пока нет активных заявок. Создайте первую выше!
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {requests.map((req) => (
                                <div key={req.id} className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
                          req.status === 'new' ? 'bg-blue-900/40 text-blue-400 border border-blue-800' :
                              req.status === 'in_progress' ? 'bg-yellow-900/40 text-yellow-400 border border-yellow-800' :
                                  req.status === 'completed' ? 'bg-green-900/40 text-green-400 border border-green-800' :
                                      'bg-red-900/40 text-red-400 border border-red-800'
                      }`}>
                        {req.status === 'new' ? 'Новая' :
                            req.status === 'in_progress' ? 'В работе' :
                                req.status === 'completed' ? 'Выполнена' : 'Отменена'}
                      </span>
                                            <span className="text-xs text-gray-500">
                        {new Date(req.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </span>
                                        </div>
                                        <h4 className="text-lg font-bold text-white">{req.services?.name || 'Услуга'}</h4>
                                        <p className="text-sm text-gray-400 mt-1"><span className="text-gray-500">Авто:</span> {req.car_model}</p>
                                        <p className="text-sm text-gray-400 mt-2 bg-[#121212] p-3 rounded border border-[#2a2a2a]">{req.description}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

            </main>
        </div>
    );
}