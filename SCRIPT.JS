const { useState, useEffect } = React;

// --- KONFIGURASI SUPABASE ---
const SUPABASE_URL = "https://sjqmbbjcxggzbllfwvgn.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqcW1iYmpjeGdnemJsbGZ3dmduIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg4OTMzNjUsImV4cCI6MjA4NDQ2OTM2NX0.KM_pf_L1gfm2QZ0WG-YrDF1piYlfk37uRbt_S1BZx7Q";

function App() {
    const [user, setUser] = useState(null);
    const [items, setItems] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [loginData, setLoginData] = useState({ user: '', pass: '' });
    const [loading, setLoading] = useState(false);

    // --- 1. FETCH DATA ---
    const fetchData = async () => {
        setLoading(true);
        try {
            const response = await fetch(`${SUPABASE_URL}/rest/v1/ghn_v17_pro?select=*`, {
                headers: {
                    "apikey": SUPABASE_KEY,
                    "Authorization": `Bearer ${SUPABASE_KEY}`
                }
            });
            const data = await response.json();
            const formattedData = data.map(d => ({
                ...d.data_json,
                supabase_id: d.id 
            }));
            setItems(formattedData);
        } catch (err) {
            console.error("Gagal mengambil data:", err);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchData();
    }, []);

    useEffect(() => {
        if (window.lucide) window.lucide.createIcons();
    }, [items, user, showForm, searchTerm]);

    // --- 2. INSERT DATA ---
    const saveToSupabase = async (newItem) => {
        try {
            await fetch(`${SUPABASE_URL}/rest/v1/ghn_v17_pro`, {
                method: "POST",
                headers: {
                    "apikey": SUPABASE_KEY,
                    "Authorization": `Bearer ${SUPABASE_KEY}`,
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal"
                },
                body: JSON.stringify({ data_json: newItem })
            });
            fetchData();
        } catch (err) {
            console.error("Gagal menyimpan:", err);
        }
    };

    // --- 3. UPDATE DATA ---
    const updateSupabase = async (poId, updatedItem) => {
        try {
            const target = items.find(it => it.id === poId);
            const dataToSend = { ...updatedItem };
            delete dataToSend.supabase_id; // Bersihkan ID internal sebelum kirim

            await fetch(`${SUPABASE_URL}/rest/v1/ghn_v17_pro?id=eq.${target.supabase_id}`, {
                method: "PATCH",
                headers: {
                    "apikey": SUPABASE_KEY,
                    "Authorization": `Bearer ${SUPABASE_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ data_json: dataToSend })
            });
            fetchData();
        } catch (err) {
            console.error("Gagal update:", err);
        }
    };

    // --- 4. DELETE DATA ---
    const deleteSupabase = async (poId) => {
        try {
            const target = items.find(it => it.id === poId);
            await fetch(`${SUPABASE_URL}/rest/v1/ghn_v17_pro?id=eq.${target.supabase_id}`, {
                method: "DELETE",
                headers: {
                    "apikey": SUPABASE_KEY,
                    "Authorization": `Bearer ${SUPABASE_KEY}`
                }
            });
            fetchData();
        } catch (err) {
            console.error("Gagal menghapus:", err);
        }
    };

    const handleLogin = (e) => {
        e.preventDefault();
        if (loginData.user === 'finance' && loginData.pass === 'finance123') setUser('finance');
        else if (loginData.user === 'gudang' && loginData.pass === 'gudang123') setUser('gudang');
        else alert('Login Gagal!');
    };

    const getToday = () => new Date().toISOString().split('T')[0];

    const savePO = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const bahans = Array.from(document.querySelectorAll('.bahan-row')).map(row => ({
            nama: row.querySelector('.in-nama').value,
            qtyPO: Number(row.querySelector('.in-qty').value),
            satuanPO: row.querySelector('.in-satuan').value,
            hargaTotal: Number(row.querySelector('.in-harga').value),
            qtyTiba: 0,
            satuanTiba: row.querySelector('.in-satuan').value,
            tglDatang: '',
            isSent: false,
            jatuhTempo: '',
            bukti: null,
            tglBayar: '',
            fotoBarang: []
        }));

        const newItem = { 
            id: Date.now(), 
            noPO: fd.get('noPO'), 
            supplier: fd.get('supplier'), 
            tglPO: fd.get('tglPO'), 
            bahans, 
            totalNilai: bahans.reduce((acc, b) => acc + b.hargaTotal, 0) 
        };

        saveToSupabase(newItem);
        setShowForm(false);
    };

    const updateBahan = (poId, idx, obj) => {
        const item = items.find(it => it.id === poId);
        const newBahans = [...item.bahans];
        newBahans[idx] = { ...newBahans[idx], ...obj };
        const updatedItem = { ...item, bahans: newBahans };
        updateSupabase(poId, updatedItem);
    };

    const sendWAMassal = (item) => {
        let rincian = item.bahans.map(b => 
            `- ${b.nama}: ${b.qtyTiba}/${b.qtyPO} ${b.satuanPO} (Rp ${b.hargaTotal.toLocaleString()}) | J.Tempo: ${b.jatuhTempo || '-'}`
        ).join('%0A');
        const msg = `*GHN - PEMBAYARAN PO*%0A%0ANo PO: ${item.noPO}%0ASupplier: ${item.supplier}%0A%0A*Rincian Bahan:*%0A${rincian}%0A%0A*TOTAL TAGIHAN: Rp ${item.totalNilai.toLocaleString()}*%0AMohon diproses. Terima kasih.`;
        window.open(`https://wa.me/?text=${msg}`, '_blank');
    };

    const getDiffDays = (date) => {
        if (!date) return null;
        return Math.ceil((new Date(date) - new Date().setHours(0,0,0,0)) / (1000 * 60 * 60 * 24));
    };

    const filteredItems = items.filter(item => {
        const s = searchTerm.toLowerCase();
        return item.noPO.toLowerCase().includes(s) || 
               item.supplier.toLowerCase().includes(s) ||
               item.bahans.some(b => b.nama.toLowerCase().includes(s));
    });

    if (!user) return (
        <div className="min-h-screen flex items-center justify-center bg-blue-950 p-6">
            <form onSubmit={handleLogin} className="bg-white p-10 rounded-[2.5rem] shadow-2xl w-full max-w-sm">
                <h2 className="text-2xl font-black text-center mb-8 text-blue-900 italic uppercase">GHN SYSTEM</h2>
                <input type="text" placeholder="User" className="w-full p-4 border rounded-2xl mb-4 font-bold outline-none" onChange={e => setLoginData({...loginData, user: e.target.value})} />
                <input type="password" placeholder="Pass" className="w-full p-4 border rounded-2xl mb-8 font-bold outline-none" onChange={e => setLoginData({...loginData, pass: e.target.value})} />
                <button className="w-full bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest active:scale-95 transition">Login</button>
            </form>
        </div>
    );

    return (
        <div className="p-4 md:p-8 max-w-[1600px] mx-auto font-sans">
            {/* Header */}
            <div className="bg-white p-6 rounded-[2rem] mb-8 flex flex-col md:flex-row justify-between items-center gap-4 shadow-sm border">
                <div className="flex items-center gap-4">
                    <div className="bg-blue-900 text-white w-12 h-12 rounded-2xl flex items-center justify-center font-black italic">GHN</div>
                    <div>
                        <h1 className="font-black text-blue-900 italic uppercase">PT. Global Heksa Natura</h1>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">Akses: {user.toUpperCase()} | {loading ? 'SYNCING...' : 'ONLINE'}</p>
                    </div>
                </div>
                
                <div className="relative w-full md:w-96">
                    <input 
                        type="text" 
                        placeholder="Cari PO / Supplier / Bahan..." 
                        className="w-full pl-6 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-xs outline-none focus:ring-2 ring-blue-500 shadow-inner"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                <button onClick={() => setUser(null)} className="text-red-500 font-black text-xs uppercase bg-red-50 px-6 py-2 rounded-xl">Log Out</button>
            </div>

            {user === 'finance' && (
                <button onClick={() => setShowForm(true)} className="mb-6 bg-blue-600 text-white px-8 py-4 rounded-2xl font-black shadow-lg hover:bg-blue-700 transition">+ BUAT PO BARU</button>
            )}

            <div className="bg-white rounded-[2.5rem] shadow-sm overflow-hidden border">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b font-black text-slate-400 uppercase italic">
                            <tr>
                                <th className="p-6">Detail PO</th>
                                <th className="p-6">Gudang (Logistik)</th>
                                <th className="p-6">Finance (Payment)</th>
                                {user === 'finance' && <th className="p-6 text-center">Action</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredItems.map(item => (
                                <tr key={item.id} className="hover:bg-slate-50/40 transition">
                                    <td className="p-6 align-top w-[320px]">
                                        <div className="text-blue-900 font-black text-lg uppercase italic mb-1">{item.supplier}</div>
                                        <div className="bg-slate-100 p-2 rounded-lg text-[9px] font-bold text-slate-500 mb-3 flex justify-between uppercase">
                                            <span>PO: {item.noPO}</span>
                                            <span>TGL: {item.tglPO}</span>
                                        </div>
                                        <div className="space-y-2">
                                            {item.bahans.map((b, i) => (
                                                <div key={i} className="flex justify-between border-b border-dashed pb-1 text-[10px]">
                                                    <span className="font-bold text-slate-600">{b.nama}</span>
                                                    <div className="text-right">
                                                        <span className="font-black text-blue-900 block">{b.qtyPO} {b.satuanPO}</span>
                                                        <span className="text-blue-400 font-bold">Rp {b.hargaTotal.toLocaleString()}</span>
                                                    </div>
                                                </div>
                                            ))}
                                            <div className="pt-2 text-blue-600 font-black text-xs italic uppercase">Total: Rp {item.totalNilai.toLocaleString()}</div>
                                        </div>
                                    </td>

                                    <td className="p-6 align-top space-y-4">
                                        {item.bahans.map((b, i) => {
                                            const isLocked = b.isSent && b.qtyTiba === b.qtyPO;
                                            return (
                                                <div key={i} className={`p-4 rounded-3xl border shadow-sm ${isLocked ? 'bg-green-50 border-green-200' : 'bg-white'}`}>
                                                    <div className="font-black text-[9px] text-blue-900 uppercase mb-3 flex justify-between">
                                                        <span>{b.nama}</span>
                                                        {isLocked && <span className="text-green-600">LOCKED ✅</span>}
                                                    </div>
                                                    {user === 'gudang' && !isLocked ? (
                                                        <div className="space-y-3">
                                                            <input type="date" value={b.tglDatang} className="w-full p-2 border rounded-xl font-bold text-[10px]" onChange={(e) => updateBahan(item.id, i, { tglDatang: e.target.value })} />
                                                            <div className="flex gap-2">
                                                                <input type="number" placeholder="Qty Tiba" value={b.qtyTiba || ''} className="w-2/3 p-2 border rounded-xl font-bold text-[10px]" onChange={(e) => updateBahan(item.id, i, { qtyTiba: Number(e.target.value) })} />
                                                                <select className="w-1/3 p-2 border rounded-xl font-bold text-[10px]" value={b.satuanTiba} onChange={(e) => updateBahan(item.id, i, { satuanTiba: e.target.value })}>
                                                                    <option>Zak</option><option>Drum</option><option>Kg</option><option>Pcs</option>
                                                                </select>
                                                            </div>
                                                            <button onClick={() => updateBahan(item.id, i, { isSent: true })} className="w-full bg-blue-900 text-white py-2 rounded-xl font-black text-[9px] uppercase italic">Update Kedatangan</button>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-2">
                                                            <div className={`p-2 rounded-xl text-center font-black text-[9px] ${b.qtyTiba === b.qtyPO ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                                                                {b.qtyTiba === b.qtyPO ? 'SESUAI' : `TIBA: ${b.qtyTiba} ${b.satuanTiba}`}
                                                            </div>
                                                            {b.tglDatang && <p className="text-[9px] font-bold text-slate-400 text-center italic">Tgl Tiba: {b.tglDatang}</p>}
                                                            {user === 'gudang' && b.isSent && (
                                                                <button onClick={() => updateBahan(item.id, i, { isSent: false })} className="w-full text-blue-600 font-bold text-[8px] uppercase underline">Edit Ulang</button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </td>

                                    <td className="p-6 align-top space-y-4">
                                        {item.bahans.map((b, i) => {
                                            const days = getDiffDays(b.jatuhTempo);
                                            const isCritical = days !== null && days <= 3 && !b.bukti;
                                            return (
                                                <div key={i} className={`p-4 rounded-3xl border shadow-sm ${!b.isSent ? 'opacity-30' : 'opacity-100'} ${b.bukti ? 'bg-green-50 border-green-200' : 'bg-white'}`}>
                                                    <p className="font-black text-[9px] text-blue-900 uppercase mb-2">{b.nama}</p>
                                                    {user === 'finance' && b.isSent ? (
                                                        <div className="space-y-3">
                                                            {!b.bukti ? (
                                                                <>
                                                                    <input type="date" value={b.jatuhTempo} className="w-full p-2 border rounded-xl font-bold text-[10px] text-red-600" onChange={(e) => updateBahan(item.id, i, { jatuhTempo: e.target.value })} />
                                                                    {b.jatuhTempo && <div className={`p-2 rounded-xl text-center font-black text-[9px] ${isCritical ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-slate-100'}`}>H-{days} Jatuh Tempo</div>}
                                                                    <label className="block bg-blue-600 text-white p-2 rounded-xl text-center font-black cursor-pointer text-[9px] uppercase">
                                                                        Upload Bukti
                                                                        <input type="file" className="hidden" onChange={(e) => { 
                                                                            const r = new FileReader(); 
                                                                            r.onload = () => updateBahan(item.id, i, { bukti: r.result, tglBayar: getToday() }); 
                                                                            r.readAsDataURL(e.target.files[0]); 
                                                                        }} />
                                                                    </label>
                                                                </>
                                                            ) : (
                                                                <div className="text-center">
                                                                    <div className="bg-green-100 text-green-700 py-1 rounded-lg font-black text-[8px] mb-1">LUNAS: {b.tglBayar}</div>
                                                                    <a href={b.bukti} target="_blank" className="text-blue-600 font-black text-[9px] underline">LIHAT BUKTI</a>
                                                                </div>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="text-center italic text-slate-300 text-[9px] py-4">{b.isSent ? 'Menunggu Finance' : 'Menunggu Gudang'}</div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </td>

                                    {user === 'finance' && (
                                        <td className="p-6 align-top">
                                            <div className="bg-blue-900 p-4 rounded-[1.5rem] space-y-3 shadow-xl">
                                                <button onClick={() => sendWAMassal(item)} className="w-full bg-green-500 text-white p-2 rounded-xl font-black text-[9px] uppercase">WA Supplier</button>
                                                <button onClick={() => { if(confirm("Hapus PO ini?")) deleteSupabase(item.id) }} className="w-full text-red-400 text-[8px] font-bold uppercase">Hapus PO</button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Input PO */}
            {showForm && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
                    <form onSubmit={savePO} className="bg-white rounded-[2rem] w-full max-w-2xl p-8 max-h-[90vh] overflow-y-auto">
                        <h2 className="text-2xl font-black text-blue-900 mb-6 uppercase italic">PO Baru</h2>
                        <div className="grid grid-cols-2 gap-4 mb-6">
                            <input name="noPO" placeholder="Nomor PO" required className="p-3 border rounded-xl font-bold text-sm" />
                            <input name="tglPO" type="date" required className="p-3 border rounded-xl font-bold text-sm" />
                            <input name="supplier" placeholder="Nama Supplier" required className="col-span-2 p-3 border rounded-xl font-bold text-sm uppercase" />
                        </div>
                        <div id="bahan-container" className="space-y-3 mb-6">
                            <div className="bahan-row flex gap-2 bg-slate-50 p-4 rounded-2xl border">
                                <input placeholder="Bahan" required className="in-nama flex-[2] p-2 border rounded-lg text-xs font-bold" />
                                <input placeholder="Qty" type="number" required className="in-qty w-16 p-2 border rounded-lg text-xs font-bold" />
                                <select className="in-satuan w-20 p-2 border rounded-lg text-xs font-bold"><option>Zak</option><option>Drum</option><option>Kg</option><option>Pcs</option></select>
                                <input placeholder="Harga" type="number" required className="in-harga w-24 p-2 border-2 border-blue-100 rounded-lg text-xs font-bold text-blue-700" />
                            </div>
                        </div>
                        <div className="flex justify-between items-center border-t pt-6">
                            <button type="button" onClick={() => {
                                const container = document.getElementById('bahan-container');
                                const row = container.querySelector('.bahan-row').cloneNode(true);
                                row.querySelectorAll('input').forEach(i => i.value = '');
                                container.appendChild(row);
                            }} className="text-blue-600 font-black text-[10px] uppercase underline">+ TAMBAH BAHAN</button>
                            <div className="flex gap-3">
                                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 font-black text-slate-400 uppercase text-xs">BATAL</button>
                                <button type="submit" className="bg-blue-600 text-white px-8 py-3 rounded-xl font-black uppercase text-xs">SIMPAN PO</button>
                            </div>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);