const form = document.getElementById("certificateForm");
const statusEl = document.getElementById("status");
const loadPaymentBtn = document.getElementById("loadPaymentBtn");

function setStatus(text, type = "") {
  statusEl.textContent = text;
  statusEl.className = `status ${type}`.trim();
}

function formatAmount(amount) {
  const parsed = Number(amount);
  if (Number.isNaN(parsed)) return amount;
  return parsed.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function safeGet(data, keys, fallback = "") {
  for (const key of keys) {
    if (data && data[key] != null && data[key] !== "") {
      return data[key];
    }
  }
  return fallback;
}

async function loadPaymentFromApi() {
  const apiUrl = document.getElementById("apiUrl").value.trim();
  const apiToken = document.getElementById("apiToken").value.trim();
  const email = document.getElementById("email").value.trim();
  const phone = document.getElementById("phone").value.trim();

  if (!apiUrl || !apiToken) {
    setStatus("Укажите URL API и API ключ.", "error");
    return;
  }

  setStatus("Запрашиваем данные оплаты из GetCourse API...");

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiToken}`
      },
      body: JSON.stringify({ email, phone })
    });

    if (!response.ok) {
      throw new Error(`Ошибка API: ${response.status}`);
    }

    const result = await response.json();
    const payment = result.payment || result.order || result.data || result;

    const paymentDate = safeGet(payment, ["paid_at", "payment_date", "date", "created_at"]);
    const paymentAmount = safeGet(payment, ["amount", "sum", "price", "total"]);
    const paymentId = safeGet(payment, ["id", "payment_id", "order_id", "number"]);

    if (paymentDate) {
      const dateOnly = String(paymentDate).slice(0, 10);
      document.getElementById("paymentDate").value = dateOnly;
    }
    if (paymentAmount) {
      document.getElementById("paymentAmount").value = paymentAmount;
    }
    if (paymentId) {
      document.getElementById("paymentId").value = paymentId;
    }

    setStatus("Данные оплаты обновлены из API.", "success");
  } catch (error) {
    setStatus(
      "Не удалось получить оплату из API. Проверьте endpoint, формат запроса и CORS. Можно заполнить поля оплаты вручную.",
      "error"
    );
    console.error(error);
  }
}

function buildPdfContent(data) {
  return [
    "Подтверждающий документ",
    "",
    `ФИО: ${data.fullName}`,
    `Email: ${data.email}`,
    `Телефон: ${data.phone}`,
    "",
    "Сведения об оплате:",
    `Дата оплаты: ${data.paymentDate}`,
    `Сумма оплаты: ${formatAmount(data.paymentAmount)} ₽`,
    `ID платежа: ${data.paymentId || "не указан"}`,
    "",
    "Документ сформирован автоматически через онлайн-сервис."
  ];
}

function generatePdf(data) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFont("helvetica", "normal");
  doc.setFontSize(14);

  const lines = buildPdfContent(data);
  let y = 20;

  lines.forEach((line, index) => {
    if (index === 0) {
      doc.setFontSize(18);
      doc.text(line, 20, y);
      doc.setFontSize(14);
    } else {
      doc.text(line, 20, y);
    }
    y += 10;
  });

  const fileName = `podtverzhdenie-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
}

loadPaymentBtn.addEventListener("click", loadPaymentFromApi);

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const data = {
    fullName: document.getElementById("fullName").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    paymentDate: document.getElementById("paymentDate").value,
    paymentAmount: document.getElementById("paymentAmount").value,
    paymentId: document.getElementById("paymentId").value.trim()
  };

  if (!data.fullName || !data.email || !data.phone || !data.paymentDate || !data.paymentAmount) {
    setStatus("Заполните обязательные поля.", "error");
    return;
  }

  generatePdf(data);
  setStatus("PDF успешно сформирован и скачан.", "success");
});
