// src/pages/InputForm.jsx
import { useState } from 'react';
import axios from 'axios';
import { Save, Sparkles, AlertTriangle } from 'lucide-react';
import Swal from 'sweetalert2';

export default function InputForm() {
  // ตั้งค่าเริ่มต้น (วันที่ = วันนี้)
  const [form, setForm] = useState({
    date: new Date().toISOString().split('T')[0], // format YYYY-MM-DD
    purchasePrice: '',
    soldQuantity: '',
    sellPrice: 50
  });

  const [loading, setLoading] = useState(false);

  // ฟังก์ชันเปลี่ยนค่าในฟอร์ม
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // คำนวณกำไรสดขณะกรอก
  const purchaseNum = parseFloat(form.purchasePrice);
  const qtyNum = parseFloat(form.soldQuantity);
  const sellNum = parseFloat(form.sellPrice);

  const isFormCalculable = !isNaN(purchaseNum) && !isNaN(qtyNum) && !isNaN(sellNum) && qtyNum > 0;
  const estimatedRevenue = isFormCalculable ? qtyNum * sellNum : 0;
  const estimatedCost = isFormCalculable ? qtyNum * purchaseNum : 0;
  const estimatedProfit = isFormCalculable ? estimatedRevenue - estimatedCost : 0;
  const estimatedProfitPerUnit = isFormCalculable ? (estimatedProfit / qtyNum) : 0;
  const estimatedMargin = isFormCalculable && estimatedRevenue > 0 ? (estimatedProfit / estimatedRevenue) * 100 : 0;
  const isLoss = isFormCalculable && estimatedProfit < 0;

  let cheerMessage = 'ช่วยขับเคลื่อนผลประกอบการให้เติบโตต่อเนื่อง';
  if (isLoss) {
    cheerMessage = 'ต้นทุนสูงกว่าราคาขาย กรุณาตรวจสอบราคาอีกครั้ง';
  } else if (estimatedProfitPerUnit >= 5) {
    cheerMessage = 'อัตรากำไรต่อหน่วยอยู่ในเกณฑ์ยอดเยี่ยม คุ้มค่าการส่งมอบ';
  } else if (qtyNum >= 500) {
    cheerMessage = 'ปริมาณส่งมอบรอบนี้สูง ช่วยเพิ่มการหมุนเวียนผลผลิต';
  } else if (estimatedProfit > 0) {
    cheerMessage = 'สร้างผลกำไรสุทธิเพิ่มขึ้นอย่างมั่นคง';
  }

  // ฟังก์ชันกดบันทึก
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // แปลงข้อมูลให้ตรงกับชื่อใน Database (ภาษาไทย)
      const payload = {
        'วันที่': form.date,
        'ราคาซื้อมะพร้าว': parseFloat(form.purchasePrice),
        'จำนวนขายมะพร้าว': parseFloat(form.soldQuantity),
        'ราคาขายมะพร้าว': parseFloat(form.sellPrice)
      };

      // ยิง API
      await axios.post('/api/transactions', payload);

      // คำนวณกำไรและยอดขายของรายการนี้
      const profit = (payload['ราคาขายมะพร้าว'] - payload['ราคาซื้อมะพร้าว']) * payload['จำนวนขายมะพร้าว'];
      const qty = payload['จำนวนขายมะพร้าว'];

      // แจ้งเตือนความสำเร็จด้วย SweetAlert2
      await Swal.fire({
        title: 'บันทึกสำเร็จ',
        html: `
          <div style="margin-top: 10px; font-family: inherit;">
            <p style="color: #6b7280; font-size: 13px; margin-bottom: 4px;">สร้างผลกำไรในรายการนี้</p>
            <p style="font-size: 2.2rem; font-weight: 800; color: #16a34a; line-height: 1.2; margin-bottom: 12px;">
              +฿${profit.toLocaleString('th-TH', { maximumFractionDigits: 0 })}
            </p>
            <p style="color: #374151; font-size: 13px; margin: 0;">
              จำนวนขาย ${qty.toLocaleString('th-TH')} ลูก
            </p>
          </div>
        `,
        confirmButtonText: 'ตกลง',
        confirmButtonColor: '#16a34a',
      });

      // ล้างค่าฟอร์ม
      setForm({
        date: new Date().toISOString().split('T')[0],
        purchasePrice: '',
        soldQuantity: '',
        sellPrice: 50
      });

    } catch (error) {
      console.error(error);

      // แจ้งเตือน Error ด้วย SweetAlert2
      Swal.fire({
        title: 'เกิดข้อผิดพลาด',
        text: error.message || 'บันทึกข้อมูลไม่สำเร็จ',
        icon: 'error',
        confirmButtonText: 'ลองใหม่',
        confirmButtonColor: '#d33'
      });

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 pb-24 max-w-md mx-auto">
      <h1 className="text-2xl font-bold text-gray-700 mb-6 text-center">
        บันทึกรายการใหม่
      </h1>

      <form onSubmit={handleSubmit} className="space-y-4">

        {/* 1. วันที่ */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">วันที่</label>
          <input
            type="date"
            name="date"
            value={form.date}
            onChange={handleChange}
            className="w-full py-3 indent-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 outline-none bg-white"
            required
          />
        </div>

        {/* 2. ราคาซื้อมะพร้าว */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">ราคาซื้อมะพร้าว (บาท)</label>
          <input
            type="number"
            name="purchasePrice"
            value={form.purchasePrice}
            onChange={handleChange}
            step="0.1"
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
            required
          />
        </div>

        {/* 3. จำนวนขายมะพร้าว */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">จำนวนขาย (ลูก)</label>
          <input
            type="number"
            name="soldQuantity"
            value={form.soldQuantity}
            onChange={handleChange}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
            required
          />
        </div>

        {/* 4. ราคาขายมะพร้าว */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">ราคาขายมะพร้าว (บาท)</label>
          <input
            type="number"
            name="sellPrice"
            value={form.sellPrice}
            onChange={handleChange}
            step="0.1"
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 outline-none"
            required
          />
        </div>

        {/* การ์ดคำนวณกำไรสดขณะกรอก */}
        {isFormCalculable && (
          <div
            className={`p-4 rounded-xl border shadow-xs ${
              isLoss
                ? 'bg-rose-50 border-rose-200'
                : 'bg-gradient-to-r from-emerald-50 via-teal-50 to-white border-emerald-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span
                className={`flex items-center gap-1.5 text-xs font-semibold ${
                  isLoss ? 'text-rose-700' : 'text-emerald-800'
                }`}
              >
                {isLoss ? (
                  <AlertTriangle size={14} className="text-rose-600 shrink-0" />
                ) : (
                  <Sparkles size={14} className="text-emerald-600 shrink-0" />
                )}
                {isLoss ? 'คาดการณ์ขาดทุนรายการนี้' : 'คาดการณ์ผลตอบแทนรายการนี้'}
              </span>
              <span
                className={`text-base font-bold tabular-nums ${
                  isLoss ? 'text-rose-600' : 'text-emerald-600'
                }`}
              >
                {isLoss ? '-' : '+'}฿
                {Math.abs(estimatedProfit).toLocaleString('th-TH', { maximumFractionDigits: 0 })}
              </span>
            </div>

            <div
              className={`flex items-center justify-between text-xs pt-2 border-t tabular-nums ${
                isLoss
                  ? 'text-rose-700 border-rose-200/70'
                  : 'text-gray-600 border-emerald-100'
              }`}
            >
              <span>กำไรเฉลี่ย: ฿{estimatedProfitPerUnit.toFixed(1)} / ลูก</span>
              <span className={`font-semibold ${isLoss ? 'text-rose-700' : 'text-emerald-700'}`}>
                Margin {estimatedMargin.toFixed(1)}%
              </span>
            </div>

            <p className={`text-xs mt-2 font-medium ${isLoss ? 'text-rose-700' : 'text-emerald-700'}`}>
              {cheerMessage}
            </p>
          </div>
        )}

        {/* ปุ่มบันทึก */}
        <button
          type="submit"
          disabled={loading}
          className="w-full mt-6 bg-green-600 text-white font-bold py-3 px-4 rounded-xl shadow-lg hover:bg-green-700 transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? 'กำลังบันทึก...' : (
            <>
              <Save size={20} /> บันทึกข้อมูล
            </>
          )}
        </button>

      </form>
    </div>
  );
}