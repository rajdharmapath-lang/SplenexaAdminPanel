// Behaviour carried over unchanged from the original HTML page.
// Runs once after the JSX markup mounts; `document`, `window`, `parent` and timers are
// scoped shims provided by useLegacyScript (see src/legacy/useLegacyScript.js).
import {
  createAdminProductAccessGrants,
  deleteAdminFeePlan,
  loadAdminFeePlans,
  loadAdminPaymentSummary,
  loadAdminProductAccessGrants,
  saveAdminFeePlan,
  updateAdminProductAccessGrants,
} from '../../services/feePlanApi';
import { loadAdminAppUsers, loadAdminCatalog } from '../../services/questionBankApi';
import { requestAdminConfirmation } from '../../services/adminConfirmation';

export default function init(document, window, parent, setTimeout, setInterval) {
const DAY_MS = 86400000;
    const subjects = [
      "Anatomy", "Physiology", "Biochemistry", "Microbiology", "Pathology",
      "Pharmacology", "Forensic Medicine", "PSM", "Ophthalmology", "ENT",
      "Medicine", "Surgery", "Obs and Gynge", "Pediatrics", "Anaesthesia",
      "Dermatology", "Psychiatry", "Orthopaedics", "Radiology"
    ];
    const products = [
      { id: "pdf-library", name: "PDF", validity: 365, activation: "After payment verification", status: "Active" },
      { id: "image-based-test", name: "Image Bank", validity: 365, activation: "After payment verification", status: "Active" },
      { id: "video-library", name: "Video", validity: 365, activation: "After payment verification", status: "Active" }
    ];
    const plans = [];
    let plansLoaded = false;
    let plansLoadError = "";
    let students = [];
    const now = new Date();
    const daysAgo = days => {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - days);
      return date.toISOString().slice(0, 10);
    };
    const timestampDaysAgo = (days, hour, minute) => {
      const date = new Date();
      date.setHours(hour, minute, 0, 0);
      date.setDate(date.getDate() - days);
      return date.toISOString();
    };
    const transactions = [
      { id: "TXN-240430-01", gatewayReference: "pay_demo_a71e42", date: timestampDaysAgo(0, 10, 24), student: "Neha Gupta", studentId: "STU-001", product: "Q Bank (19 Subjects)", productId: "q-bank-19", baseFee: 4999, discountPercent: 0, discountAmount: 0, amount: 4999, tax: 0, paymentMethod: "UPI · Illustrative", status: "Success", refundHistory: [], entitlementStatus: "Active" },
      { id: "TXN-240430-02", gatewayReference: "pay_demo_b93c14", date: timestampDaysAgo(0, 9, 18), student: "Karan Mehta", studentId: "STU-002", product: "Grand Test", productId: "grand-test", baseFee: 999, discountPercent: 0, discountAmount: 0, amount: 999, tax: 0, paymentMethod: "Card · Illustrative", status: "Success", refundHistory: [], entitlementStatus: "Active" },
      { id: "TXN-240429-03", gatewayReference: "pay_demo_f35a90", date: timestampDaysAgo(1, 6, 45), student: "Riya Nair", studentId: "STU-003", product: "Subject-wise Test (19 Subjects)", productId: "subject-wise-test", baseFee: 2999, discountPercent: 0, discountAmount: 0, amount: 2999, tax: 0, paymentMethod: "UPI · Illustrative", status: "Pending", refundHistory: [], entitlementStatus: "Not granted" },
      { id: "TXN-240429-04", gatewayReference: "pay_demo_62bc18", date: timestampDaysAgo(1, 4, 12), student: "Vikram Reddy", studentId: "STU-004", product: "PDF", productId: "pdf-library", baseFee: 1999, discountPercent: 0, discountAmount: 0, amount: 1999, tax: 0, paymentMethod: "Net banking · Illustrative", status: "Success", refundHistory: [], entitlementStatus: "Active" },
      { id: "TXN-240428-05", gatewayReference: "pay_demo_09de23", date: timestampDaysAgo(2, 11, 37), student: "Pooja Sharma", studentId: "STU-005", product: "PLAN A", productId: "plan-a", baseFee: 14999, discountPercent: 10, discountAmount: 1499.9, amount: 13499, tax: 0, paymentMethod: "Card · Illustrative", status: "Failed", refundHistory: [], entitlementStatus: "Not granted" },
      { id: "TXN-240425-06", gatewayReference: "pay_demo_35bc17", date: timestampDaysAgo(5, 15, 5), student: "Neha Gupta", studentId: "STU-001", product: "Image-based Test", productId: "image-based-test", baseFee: 1999, discountPercent: 0, discountAmount: 0, amount: 1999, tax: 0, paymentMethod: "UPI · Illustrative", status: "Refunded", refundHistory: [{ date: timestampDaysAgo(3, 11, 20), amount: 1999, reference: "ref_demo_4999" }], entitlementStatus: "Revoked" },
      { id: "TXN-240422-07", gatewayReference: "pay_demo_0da419", date: timestampDaysAgo(8, 8, 30), student: "Karan Mehta", studentId: "STU-002", product: "PLAN B", productId: "plan-b", baseFee: 6999, discountPercent: 0, discountAmount: 0, amount: 6999, tax: 0, paymentMethod: "UPI · Illustrative", status: "Success", refundHistory: [], entitlementStatus: "Active" },
      { id: "TXN-240418-08", gatewayReference: "pay_demo_c179aa", date: timestampDaysAgo(12, 13, 14), student: "Riya Nair", studentId: "STU-003", product: "Video", productId: "video-library", baseFee: 4999, discountPercent: 0, discountAmount: 0, amount: 4999, tax: 0, paymentMethod: "Card · Illustrative", status: "Success", refundHistory: [], entitlementStatus: "Active" },
      { id: "TXN-240410-09", gatewayReference: "pay_demo_e308cd", date: timestampDaysAgo(20, 7, 40), student: "Vikram Reddy", studentId: "STU-004", product: "Image Bank", productId: "image-bank", baseFee: 1499, discountPercent: 0, discountAmount: 0, amount: 1499, tax: 0, paymentMethod: "UPI · Illustrative", status: "Success", refundHistory: [], entitlementStatus: "Active" },
      { id: "TXN-240405-10", gatewayReference: "pay_demo_a915f0", date: timestampDaysAgo(25, 16, 25), student: "Pooja Sharma", studentId: "STU-005", product: "PLAN C", productId: "plan-c", baseFee: 19999, discountPercent: 0, discountAmount: 0, amount: 19999, tax: 0, paymentMethod: "Card · Illustrative", status: "Success", refundHistory: [], entitlementStatus: "Active" }
    ];
    const entitlements = [
      { id: "ENT-1001", student: "Neha Gupta", studentId: "STU-001", product: "Q Bank (19 Subjects)", productId: "q-bank-19", subjects: ["Anatomy", "Physiology"], activation: "Immediate after verification", validity: 365, start: daysAgo(20), status: "Active", expiryReminders: true },
      { id: "ENT-1002", student: "Karan Mehta", studentId: "STU-002", product: "Grand Test", productId: "grand-test", activation: "Immediate after verification", validity: 365, start: daysAgo(45), status: "Active", expiryReminders: true },
      { id: "ENT-1003", student: "Riya Nair", studentId: "STU-003", product: "Subject-wise Test (19 Subjects)", productId: "subject-wise-test", subjects: ["Medicine"], activation: "Immediate after verification", validity: 365, start: daysAgo(15), status: "Active", expiryReminders: true },
      { id: "ENT-1004", student: "Vikram Reddy", studentId: "STU-004", product: "PDF", productId: "pdf-library", activation: "Immediate after verification", validity: 365, start: daysAgo(62), status: "Active", expiryReminders: true },
      { id: "ENT-1005", student: "Pooja Sharma", studentId: "STU-005", product: "Q Bank (19 Subjects)", productId: "q-bank-19", planName: "PLAN A", subjects, activation: "After payment verification", validity: 365, start: daysAgo(5), status: "Active", expiryReminders: true },
      { id: "ENT-1006", student: "Pooja Sharma", studentId: "STU-005", product: "Grand Test", productId: "grand-test", planName: "PLAN A", activation: "After payment verification", validity: 365, start: daysAgo(5), status: "Active", expiryReminders: true }
    ];
    const accessGrants = [];
    let accessGrantsLoaded = false;
    let accessGrantsLoadError = "";
    const coupons = [
      { code: "PDF10", discount: 10, product: "PDF", expiry: daysAgo(-30), redemptions: 128, status: "Published" },
      { code: "IMAGE5", discount: 5, product: "Image Based", expiry: daysAgo(-15), redemptions: 76, status: "Published" },
      { code: "VIDEO15", discount: 15, product: "Video", expiry: daysAgo(2), redemptions: 34, status: "Draft" }
    ];
    const studentColors = ["#18aaba", "#8164ec", "#138eba", "#0f73b8", "#f0a332"];
    const pageSize = 6;
    let activeTab = "fees";
    let editingPlanId = null;
    let removedPricingMonths = new Set();
    let selectedPlanProductIds = [];
    let selectedPlanSubjects = {};
    let selectedPlanTests = {};
    let selectedTransactionId = null;
    let editingAccessUserId = null;
    let transactionPage = 1;
    let summaryRequestId = 0;
    let toastTimer;

    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
    }
    function initials(name) { return name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase(); }
    function formatDate(value) {
      if (!value) return "—";
      const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
      return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    }
    function toDateInputValue(value) {
      const date = String(value || "").slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : daysAgo(0);
    }
    function formatDateTime(value) {
      const date = new Date(value);
      return `${date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} ${date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
    }
    function formatRupees(value, decimals = 0) {
      return `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
    }
    function statusClass(status) { return String(status).toLowerCase().replace(/\s+/g, "-"); }
    function pricingOptionsFor(plan) {
      const discount = Math.min(100, Math.max(0, Number(plan.discount) || 0));
      const options = Array.isArray(plan.pricingOptions)
        ? plan.pricingOptions
          .filter(option => Number.isInteger(Number(option.months)) && Number(option.months) > 0 && Number.isFinite(Number(option.offerPrice ?? option.price)) && Number(option.offerPrice ?? option.price) >= 0)
          .map(option => {
            const actualPrice = Number.isFinite(Number(option.actualPrice)) && option.actualPrice !== ""
              ? Number(option.actualPrice)
              : Number(option.price ?? option.offerPrice);
            const offerPrice = option.offerPrice !== undefined && option.offerPrice !== null && option.offerPrice !== ""
              ? Number(option.offerPrice)
              : actualPrice * (1 - discount / 100);
            return { ...option, actualPrice, offerPrice, price: offerPrice };
          })
        : [];
      if (options.length) return [...options].sort((a, b) => Number(a.months) - Number(b.months));
      const actualPrice = Math.max(0, Number(plan.baseFee) || 0);
      const offerPrice = actualPrice * (1 - discount / 100);
      return [{ months: Math.max(1, Math.round(Number(plan.validity || 90) / 30)), actualPrice, offerPrice, price: offerPrice }];
    }
    function productValidity() { return 365; }
    function productIcon(product) {
      const icons = {
        full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v14H4zM8 9h8m-8 4h8m-8 4h5"/></svg>',
        test: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h3"/></svg>',
        "image-based-test": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></svg>',
        video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/><path d="m8 10 4 2-4 2v-4Z" fill="currentColor"/></svg>',
        pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 13h8m-8 4h5"/></svg>',
        live: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 3 4 3 4-3m-7 9 3 2 3-2"/></svg>'
      };
      return icons[product.id] || icons.full;
    }
    function productCell(product, note = "") {
      const subjectDetails = product.subjects
        ? `<details class="subject-dropdown"><summary>View ${product.subjects.length} subjects</summary><span>${product.subjects.map(escapeHtml).join(" · ")}</span></details>`
        : "";
      return `<div class="product-cell"><span class="product-icon">${productIcon(product)}</span><div class="product-copy">${escapeHtml(product.name)}${note ? `<small>${escapeHtml(note)}</small>` : ""}${subjectDetails}</div></div>`;
    }
    function showToast(message) {
      const toast = document.getElementById("toast");
      toast.textContent = message;
      toast.classList.add("is-visible");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 5000);
    }
    function syncQuestionBankProducts() {
      let questionBankProducts;
      let questionBankSubjects;
      let questionBankTests;
      try {
        questionBankProducts = JSON.parse(window.sessionStorage.getItem("fmge-question-bank-products") || "[]");
        questionBankSubjects = JSON.parse(window.sessionStorage.getItem("fmge-question-bank-subjects") || "[]");
        questionBankTests = JSON.parse(window.sessionStorage.getItem("fmge-question-bank-tests") || "[]");
      } catch (error) {
        console.error("Could not load Question Bank products, subjects, or tests for payment access.", error);
        showToast("Question Bank products and tests could not be loaded. Refresh and try again.");
        return;
      }
      if (!Array.isArray(questionBankProducts) || !Array.isArray(questionBankSubjects) || !Array.isArray(questionBankTests)) {
        console.error("Question Bank product, subject, and test data must be stored as arrays.");
        showToast("Question Bank product or test data is invalid and could not be loaded.");
        return;
      }
      products.splice(0, products.length, ...products.filter(product => !product.fromQuestionBank));
      const knownProductIds = new Set(products.map(product => product.id));
      const subjectNamesById = new Map(questionBankSubjects
        .filter(subject => subject && typeof subject.id === "string" && typeof subject.name === "string")
        .map(subject => [String(subject.id), subject.name]));
      questionBankProducts.forEach(questionBankProduct => {
        if (!questionBankProduct || typeof questionBankProduct.id !== "string" || typeof questionBankProduct.name !== "string") {
          console.warn("Skipping an invalid Question Bank product in payment access.");
          return;
        }
        if (knownProductIds.has(questionBankProduct.id)) {
          console.warn(`Skipping duplicate Question Bank product ID: ${questionBankProduct.id}`);
          return;
        }
        knownProductIds.add(questionBankProduct.id);
        const productSubjects = [...new Set(questionBankSubjects
          .filter(subject => subject?.productId === questionBankProduct.id && typeof subject.name === "string")
          .map(subject => subject.name))];
        const productTests = questionBankTests
          .filter(test => test?.productId === questionBankProduct.id && typeof test.id === "string" && typeof test.title === "string")
          .map(test => ({
            id: test.id,
            title: test.title,
            subjectName: subjectNamesById.get(String(test.subjectId)) || "",
          }));
        products.push({
          id: questionBankProduct.id,
          name: questionBankProduct.name,
          accessType: questionBankProduct.accessType,
          ...(productSubjects.length ? { subjects: productSubjects } : {}),
          tests: productTests,
          validity: 365,
          activation: "After payment verification",
          status: questionBankProduct.isActive === false ? "Inactive" : "Active",
          fromQuestionBank: true
        });
      });
    }
    async function refreshQuestionBankProducts() {
      const catalog = await loadAdminCatalog(window);
      window.sessionStorage.setItem("fmge-question-bank-products", JSON.stringify(catalog.products));
      window.sessionStorage.setItem("fmge-question-bank-subjects", JSON.stringify(catalog.subjects));
      window.sessionStorage.setItem("fmge-question-bank-tests", JSON.stringify(catalog.tests));
      syncQuestionBankProducts();
      if (plansLoaded) renderFees();
    }
    function closeModals() {
      document.querySelectorAll(".modal-backdrop.is-open").forEach(modal => modal.classList.remove("is-open"));
      document.body.style.overflow = "";
    }
    function getProduct(productId) { return products.find(product => String(product.id) === String(productId)); }
    function getPlan(planId) { return plans.find(plan => String(plan.id) === String(planId)); }
    async function reloadFeePlans() {
      plansLoadError = "";
      const savedPlans = await loadAdminFeePlans(window);
      plans.splice(0, plans.length, ...savedPlans);
      plansLoaded = true;
      renderFees();
    }
    function planSubjectsFor(plan, productId) {
      const product = getProduct(productId);
      if (!product?.subjects) return [];
      return plan.productSubjects?.[productId] || [...product.subjects];
    }
    function planTestsFor(plan, productId) {
      const product = getProduct(productId);
      if (!product?.fromQuestionBank) return [];
      if (Object.prototype.hasOwnProperty.call(plan.productTests || {}, productId)) {
        const selectedIds = new Set(plan.productTests[productId]);
        return product.tests.filter(test => selectedIds.has(test.id));
      }
      return [...product.tests];
    }
    function setTab(tab) {
      activeTab = tab;
      document.querySelectorAll("[data-tab]").forEach(button => button.setAttribute("aria-selected", String(button.dataset.tab === tab)));
      document.querySelectorAll(".tab-panel").forEach(panel => { panel.hidden = panel.id !== `panel-${tab}`; });
      if (tab === "transactions") renderTransactions();
      if (tab === "access") reloadAccessGrants();
      if (tab === "discounts") renderCoupons();
    }

    function renderFees() {
      const query = document.getElementById("global-search").value.trim().toLowerCase();
      const visiblePlans = plans.filter(plan => {
        const searchable = `${plan.name} ${plan.description || ""} ${plan.productIds.map(id => getProduct(id)?.name || "").join(" ")}`.toLowerCase();
        return !query || searchable.includes(query);
      });
      document.getElementById("fee-rows").innerHTML = visiblePlans.length ? visiblePlans.map(plan => {
        const includedProducts = plan.productIds.map(id => getProduct(id)).filter(Boolean);
        const pricingOptions = pricingOptionsFor(plan);
        const productsLabel = includedProducts.length ? `<div class="plan-products-list">${includedProducts.map(product => {
          const includedSubjects = planSubjectsFor(plan, product.id);
          const subjectCount = product.subjects?.length || 0;
          const subjectLabel = product.subjects
            ? includedSubjects.length === subjectCount ? `All ${subjectCount} subjects` : `${includedSubjects.length} of ${subjectCount} subjects`
            : "";
          const includedTests = planTestsFor(plan, product.id);
          const testLabel = product.fromQuestionBank ? `${includedTests.length} of ${product.tests.length} tests` : "";
          return `<div>${escapeHtml(product.name)}${product.subjects ? `<details class="subject-dropdown"><summary>${subjectLabel}</summary><span>${includedSubjects.map(escapeHtml).join(" · ") || "No subjects selected"}</span></details>` : ""}${product.fromQuestionBank ? `<details class="subject-dropdown"><summary>${escapeHtml(testLabel)}</summary><span>${includedTests.map(test => escapeHtml(test.title)).join(" · ") || "No tests selected"}</span></details>` : ""}</div>`;
        }).join("")}</div>` : "Add products before publishing";
        const planIsPriced = pricingOptions.some(option => Number(option.offerPrice) > 0);
        const actualPrices = planIsPriced ? `<div class="plan-price-list">${pricingOptions.map(option => `<span>${option.months} mo · ${formatRupees(option.actualPrice)}</span>`).join("")}</div>` : "Not set";
        const offerPrices = planIsPriced ? `<div class="plan-price-list">${pricingOptions.map(option => `<span>${option.months} mo · ${formatRupees(option.offerPrice)}</span>`).join("")}</div>` : "Not set";
        return `
        <tr><td><strong>${escapeHtml(plan.name)}</strong>${plan.description ? `<small class="plan-description-cell">${escapeHtml(plan.description)}</small>` : ""}</td><td>${productsLabel}</td><td class="money">${actualPrices}</td>
          <td class="money"><strong>${offerPrices}</strong></td><td>${pricingOptions.map(option => `${option.months} mo`).join(" / ")}</td>
          <td>${escapeHtml(plan.paymentMode)}</td><td><span class="status-pill ${statusClass(plan.status)}">${escapeHtml(plan.status)}</span></td>
          <td><div class="fee-actions"><button class="round-action" type="button" data-action="edit-fee" data-id="${plan.id}" aria-label="Edit ${escapeHtml(plan.name)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/></svg></button><button class="round-action" type="button" data-action="preview-fee" data-id="${plan.id}" aria-label="Preview ${escapeHtml(plan.name)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button><div class="more-wrap"><button class="round-action" type="button" data-action="more-fee" data-id="${plan.id}" aria-label="More actions for ${escapeHtml(plan.name)}" aria-expanded="false"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></button><div class="more-menu" data-fee-menu="${plan.id}" hidden><button type="button" data-action="toggle-fee" data-id="${plan.id}">${plan.status === "Published" ? "Unpublish plan" : "Publish plan"}</button><button type="button" class="danger-action" data-action="delete-fee" data-id="${plan.id}">Delete plan</button></div></div></div></td>
        </tr>`;
      }).join("") : `<tr class="empty-row"><td colspan="8">${plansLoaded ? (plansLoadError ? escapeHtml(plansLoadError) : "No fee plans match your search.") : "Loading fee plans…"}</td></tr>`;
    }

    function entitlementExpiry(entitlement) {
      if (!entitlement.start) return "";
      const date = new Date(`${entitlement.start}T12:00:00`);
      date.setDate(date.getDate() + Number(entitlement.validity));
      return date.toISOString().slice(0, 10);
    }

    function renderAccessTable() {
      const queries = [document.getElementById("access-search").value, document.getElementById("global-search").value].map(value => value.trim().toLowerCase()).filter(Boolean);
      const status = document.getElementById("access-status-filter").value;
      const groupsByUser = new Map();
      accessGrants.forEach(item => {
        const group = groupsByUser.get(item.studentId) || {
          userId: item.studentId,
          student: item.student,
          mobile: item.mobile,
          grants: [],
        };
        group.grants.push(item);
        groupsByUser.set(item.studentId, group);
      });
      function statusForGroup(group) {
        return group.grants.some(item => item.status === "Active") ? "Active" : "Inactive";
      }
      const rows = Array.from(groupsByUser.values()).filter(group => {
        const productsText = group.grants
          .filter(item => item.status !== "Revoked")
          .map(item => item.product)
          .join(" ");
        const searchable = `${group.student} ${group.mobile} ${productsText}`.toLowerCase();
        return queries.every(query => searchable.includes(query)) &&
          (!status || statusForGroup(group) === status);
      });
      const emptyMessage = !accessGrantsLoaded
        ? "Loading access grants…"
        : accessGrantsLoadError
          ? accessGrantsLoadError
          : "No product access grants match these filters.";
      function dateGrantForGroup(group) {
        return group.grants.find(item => item.status === "Active")
          || group.grants.find(item => item.status !== "Revoked")
          || group.grants[0];
      }
      document.getElementById("access-rows").innerHTML = rows.length ? rows.map(group => {
        const editableGrants = group.grants.filter(item => item.status !== "Revoked");
        const products = [...new Set(editableGrants.map(item => item.product))];
        const status = statusForGroup(group);
        const dateGrant = dateGrantForGroup(group);
        return `
        <tr><td><span class="transaction-name">${escapeHtml(group.student)}</span><small class="product-subject-note">${escapeHtml(group.mobile || "No mobile number")}</small></td>
          <td>${products.length ? escapeHtml(products.join(", ")) : "—"}</td>
          <td>${formatDate(dateGrant.start)}</td>
          <td>${escapeHtml(`${dateGrant.validity} days`)}</td>
          <td>${formatDate(dateGrant.validUntil)}</td>
          <td><span class="status-pill ${statusClass(status)}">${escapeHtml(status)}</span></td>
          <td>${editableGrants.length ? `<button class="access-edit-button" type="button" data-action="edit-entitlement" data-user-id="${escapeHtml(group.userId)}">Edit</button>` : "—"}</td></tr>`;
      }).join("") : `<tr class="empty-row"><td colspan="7">${escapeHtml(emptyMessage)}</td></tr>`;
    }

    async function reloadAccessGrants() {
      accessGrantsLoaded = false;
      accessGrantsLoadError = "";
      renderAccessTable();
      try {
        const grants = await loadAdminProductAccessGrants(window);
        accessGrants.splice(0, accessGrants.length, ...grants.map(grant => ({
          id: grant.id,
          studentId: grant.userId,
          student: grant.studentName,
          mobile: grant.mobile,
          product: grant.productName,
          productId: grant.productId,
          subjects: grant.subjectNames,
          testIds: grant.testIds,
          tests: grant.tests,
          start: grant.startsAt,
          validUntil: grant.validUntil,
          validity: grant.validityDays,
          status: grant.status,
        })));
        accessGrantsLoaded = true;
      } catch (error) {
        console.error("Could not load product access grants.", error);
        accessGrantsLoadError = error.message;
      }
      renderAccessTable();
    }

    function inDateRange(transaction) {
      const range = document.getElementById("date-range").value;
      const date = new Date(transaction.date);
      if (range === "all") return true;
      if (range === "custom") {
        const from = document.getElementById("date-from").value;
        const to = document.getElementById("date-to").value;
        if (!from || !to || from > to) return false;
        const day = date.toISOString().slice(0, 10);
        return day >= from && day <= to;
      }
      return (Date.now() - date.getTime()) / DAY_MS <= Number(range);
    }
    function filteredTransactions() {
      const queries = [document.getElementById("transaction-search").value, document.getElementById("global-search").value].map(value => value.trim().toLowerCase()).filter(Boolean);
      const status = document.getElementById("transaction-status-filter").value;
      return transactions.filter(transaction => {
        const searchable = `${transaction.id} ${transaction.gatewayReference} ${transaction.student} ${transaction.product}`.toLowerCase();
        const searchMatches = queries.every(query => searchable.includes(query));
        return searchMatches && (!status || transaction.status === status) && inDateRange(transaction);
      });
    }
    function renderRecentTransactions() {
      const query = document.getElementById("global-search").value.trim().toLowerCase();
      const latest = [...transactions].filter(transaction => {
        const searchable = `${transaction.id} ${transaction.gatewayReference} ${transaction.student} ${transaction.product}`.toLowerCase();
        return inDateRange(transaction) && (!query || searchable.includes(query));
      }).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
      document.getElementById("recent-transaction-rows").innerHTML = latest.length ? latest.map(transaction => `
        <tr><td>${formatDateTime(transaction.date)}</td><td><button class="transaction-open transaction-name" type="button" data-action="transaction-details" data-id="${transaction.id}">${escapeHtml(transaction.student)}</button></td>
          <td>${escapeHtml(transaction.product.replace(/^FMGE /, ""))}</td><td class="money">${formatRupees(transaction.amount)}</td>
          <td><span class="status-pill ${statusClass(transaction.status)}">${escapeHtml(transaction.status)}</span></td></tr>`).join("")
        : '<tr class="empty-row"><td colspan="5">No transactions in this date range.</td></tr>';
    }
    function renderTransactions() {
      const all = filteredTransactions();
      const pageCount = Math.max(1, Math.ceil(all.length / pageSize));
      transactionPage = Math.min(transactionPage, pageCount);
      const start = (transactionPage - 1) * pageSize;
      const pageRows = all.slice(start, start + pageSize);
      document.getElementById("all-transaction-rows").innerHTML = pageRows.length ? pageRows.map(transaction => `
        <tr><td>${formatDateTime(transaction.date)}</td><td><button class="transaction-open transaction-name" type="button" data-action="transaction-details" data-id="${transaction.id}">${escapeHtml(transaction.student)}</button></td>
          <td>${escapeHtml(transaction.product)}</td><td class="money">${formatRupees(transaction.amount)}</td>
          <td><span class="status-pill ${statusClass(transaction.status)}">${escapeHtml(transaction.status)}</span></td><td>${escapeHtml(transaction.id)}</td></tr>`).join("")
        : '<tr class="empty-row"><td colspan="6">No transactions match these filters.</td></tr>';
      document.getElementById("transaction-count").textContent = all.length ? `Showing ${start + 1}–${Math.min(start + pageSize, all.length)} of ${all.length} transactions` : "Showing 0 transactions";
      renderTransactionPagination(pageCount);
    }
    function renderTransactionPagination(pageCount) {
      const nav = document.getElementById("transaction-pagination");
      if (pageCount <= 1) { nav.innerHTML = ""; return; }
      nav.innerHTML = `<button class="page-button" type="button" data-page="${transactionPage - 1}" ${transactionPage === 1 ? "disabled" : ""} aria-label="Previous page">‹</button>${Array.from({ length: pageCount }, (_, index) => `<button class="page-button${transactionPage === index + 1 ? " current" : ""}" type="button" data-page="${index + 1}" aria-label="Page ${index + 1}">${index + 1}</button>`).join("")}<button class="page-button" type="button" data-page="${transactionPage + 1}" ${transactionPage === pageCount ? "disabled" : ""} aria-label="Next page">›</button>`;
    }

    const chartColors = ["#10b98b", "#8b5bea", "#ff9a35", "#fa5571", "#26a6ea"];
    function renderChart() {
      const metric = document.getElementById("chart-metric").value;
      const relevantTransactions = transactions.filter(transaction => transaction.status === "Success" && inDateRange(transaction));
      const activeEntitlements = entitlements.filter(item => item.status === "Active");
      const metricItems = metric === "plans" ? plans : products;
      const values = metricItems.map(item => {
        if (metric === "plans") return item.status === "Published" ? 1 : 0;
        if (metric === "sales") return relevantTransactions.filter(transaction => transaction.productId === item.id).length;
        if (metric === "revenue") return relevantTransactions.filter(transaction => transaction.productId === item.id).reduce((sum, transaction) => sum + transaction.amount, 0);
        return activeEntitlements.filter(entitlement => entitlement.productId === item.id).length;
      });
      const total = values.reduce((sum, value) => sum + value, 0);
      const labels = {
        plans: { title: "Published plans", center: "Published plans" },
        sales: { title: "Successful sales by product", center: "Successful sales" },
        revenue: { title: "Net successful collections by product", center: "Collections" },
        entitlements: { title: "Active entitlements by product", center: "Active access" }
      }[metric];
      document.getElementById("chart-subtitle").textContent = labels.title;
      document.getElementById("donut-label").textContent = labels.center;
      document.getElementById("donut-total").textContent = metric === "revenue" ? formatRupees(total) : String(total);
      const nonZero = values.map((value, index) => ({ value, index })).filter(item => item.value > 0);
      let angle = 0;
      const segments = nonZero.map(({ value, index }) => {
        const start = angle;
        angle += total ? value / total * 100 : 0;
        return `${chartColors[index % chartColors.length]} ${start}% ${angle}%`;
      });
      document.getElementById("product-donut").style.background = segments.length ? `conic-gradient(${segments.join(",")})` : "#e4eff7";
      document.getElementById("product-donut").setAttribute("aria-label", `${labels.title}; total ${metric === "revenue" ? formatRupees(total) : total}`);
      document.getElementById("product-legend").innerHTML = metricItems.map((item, index) =>
        `<li class="legend-row"><span class="legend-dot" style="background:${chartColors[index % chartColors.length]}"></span><span>${escapeHtml(item.name.replace(/^FMGE /, ""))}</span><strong>${metric === "revenue" ? formatRupees(values[index]) : values[index]}</strong></li>`
      ).join("");
    }

    function renderCoupons() {
      document.getElementById("coupon-rows").innerHTML = coupons.length ? coupons.map(coupon => `
        <tr><td><strong style="color:#012169">${escapeHtml(coupon.code)}</strong></td><td>${coupon.discount}% off</td><td>${escapeHtml(coupon.product)}</td><td>${formatDate(coupon.expiry)}</td><td>${coupon.redemptions}</td><td><span class="status-pill ${statusClass(coupon.status)}">${escapeHtml(coupon.status)}</span></td><td><button class="round-action" type="button" data-action="toggle-coupon" data-code="${escapeHtml(coupon.code)}" aria-label="Toggle ${escapeHtml(coupon.code)}">${coupon.status === "Published" ? "✓" : "↗"}</button></td></tr>`).join("")
        : '<tr class="empty-row"><td colspan="7">No coupons created yet.</td></tr>';
    }

    function setSelectOptions(select, options, placeholder) {
      select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` + options.map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join("");
    }
    function closeFeeMenus() {
      document.querySelectorAll("[data-fee-menu]").forEach(menu => {
        menu.hidden = true;
        menu.classList.remove("opens-above");
      });
      document.querySelectorAll('[data-action="more-fee"]').forEach(button => button.setAttribute("aria-expanded", "false"));
    }
    function positionFeeMenu(menu, button) {
      const tableWrap = button.closest(".table-wrap");
      const buttonRect = button.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();
      const wrapRect = tableWrap.getBoundingClientRect();
      menu.classList.toggle(
        "opens-above",
        buttonRect.bottom + menuRect.height + 4 > wrapRect.bottom,
      );
    }
    function renderAccessProductOptions() {
      document.getElementById("access-product-options").innerHTML = products.map(product => `
        <div class="product-choice">
          <label><input type="checkbox" name="accessProducts" value="${escapeHtml(product.id)}" ${product.status === "Inactive" ? "disabled" : ""}> ${escapeHtml(product.name)}${product.accessType ? ` · ${escapeHtml(product.accessType)}` : ""}${product.status !== "Active" ? ` · ${escapeHtml(product.status)}` : ""}${product.fromQuestionBank ? " · Question Bank" : ""}</label>
          ${product.tests?.length ? `<details class="subject-dropdown"><summary>Assessments</summary><div class="subject-options">${product.tests.map((test, index) => `
            <label class="subject-choice"><input type="checkbox" name="accessTests" data-product-id="${escapeHtml(product.id)}" value="${escapeHtml(test.id)}" id="access-test-${escapeHtml(product.id)}-${index}"> ${escapeHtml(test.title)}</label>`).join("")}</div></details>` : ""}
        </div>`).join("");
    }
    function renderAccessPlanOptions() {
      const availablePlans = plans.filter(plan =>
        String(plan.name).trim().toUpperCase() !== "IBT" ||
        plan.productIds.includes("image-based-test")
      );
      document.getElementById("access-plan-options").innerHTML = availablePlans.length ? availablePlans.map(plan => {
        const included = plan.productIds.map(id => getProduct(id)?.name).filter(Boolean);
        const planLabel = String(plan.name).trim().toUpperCase() === "IBT"
          ? included.join(" + ")
          : plan.name;
        const description = included.length ? included.map(product => {
          const details = [];
          if (product.subjects) details.push(`${planSubjectsFor(plan, product.id).length}/${product.subjects.length} subjects`);
          if (product.fromQuestionBank) details.push(`${planTestsFor(plan, product.id).length}/${product.tests.length} tests`);
          return details.length ? `${product.name} (${details.join(", ")})` : product.name;
        }).join(", ") : "No products added yet";
        return `<div class="product-choice"><label><input type="checkbox" name="accessPlans" value="${escapeHtml(plan.id)}" ${included.length ? "" : "disabled"}> ${escapeHtml(planLabel)}${plan.status === "Draft" ? " · Draft" : ""}</label><span class="form-hint">${escapeHtml(description)}</span></div>`;
      }).join("") : `<span class="plan-product-empty">${plans.length ? "No other saved plans available." : "No plans created yet."}</span>`;
    }
    function renderAccessStudentOptions() {
      const container = document.getElementById("access-student-options");
      container.innerHTML = students.length ? students.map(student => {
        const dialCode = String(student.dialCode || "").replace(/\D/g, "");
        const phone = String(student.phone || "").replace(/\D/g, "");
        const mobile = `${dialCode ? `+${dialCode} ` : ""}${phone || "Not provided"}`;
        return `<div class="product-choice"><label><input type="checkbox" name="accessStudents" value="${escapeHtml(String(student.id))}"> ${escapeHtml(String(student.name || "Name not provided").trim())} · ${escapeHtml(mobile)}</label></div>`;
      }).join("") : '<span class="plan-product-empty">No App users found.</span>';
    }
    function updateAccessExpiryPreview() {
      const start = document.getElementById("access-start").value;
      const validityDays = Number(document.getElementById("access-validity").value);
      const preview = document.getElementById("access-expiry-preview");
      if (!start || !Number.isSafeInteger(validityDays) || validityDays < 1) {
        preview.value = "";
        return;
      }
      const startsAtMs = new Date(`${start}T00:00:00`).getTime();
      const expiry = new Date(startsAtMs + validityDays * 86400000);
      preview.value = Number.isFinite(expiry.getTime())
        ? `${expiry.getFullYear()}-${String(expiry.getMonth() + 1).padStart(2, "0")}-${String(expiry.getDate()).padStart(2, "0")}`
        : "";
    }
    function populateAccessEdit(userId) {
      const userGrants = accessGrants.filter(grant =>
        grant.studentId === userId && grant.status !== "Revoked"
      );
      if (!userGrants.length) {
        showToast("No editable access grants were found for this student.");
        return false;
      }

      const selectedStudent = students.find(student => String(student.id) === userId);
      if (!selectedStudent) {
        showToast("The selected App user could not be loaded.");
        return false;
      }
      document.querySelectorAll('#access-student-options input[name="accessStudents"]').forEach(input => {
        input.checked = input.value === userId;
        input.disabled = input.value !== userId;
      });
      document.getElementById("access-students-summary").textContent =
        `${selectedStudent.name || "Student"} selected`;

      const grantsByProduct = new Map();
      userGrants.forEach(grant => {
        if (!grantsByProduct.has(String(grant.productId))) {
          grantsByProduct.set(String(grant.productId), grant);
        }
      });
      const missingProduct = [...grantsByProduct.keys()].find(productId => !getProduct(productId));
      if (missingProduct) {
        showToast("Some current access products are no longer in the catalog. Refresh the catalog before editing this student.");
        return false;
      }
      document.querySelectorAll('#access-product-options input[name="accessProducts"]').forEach(input => {
        const grant = grantsByProduct.get(input.value);
        if (!grant) return;
        input.disabled = false;
        input.checked = true;
        const product = getProduct(input.value);
        const productChoice = input.closest(".product-choice");
        productChoice.querySelectorAll("details").forEach(details => { details.open = true; });
        if (product?.tests?.length) {
          const grantedTestIds = new Set(grant.testIds === null
            ? product.tests.map(test => String(test.id))
            : (grant.testIds || []).map(String));
          const subjectNames = Array.isArray(grant.subjects) ? grant.subjects : null;
          const testIds = product.tests
            .filter(test => grantedTestIds.has(String(test.id)) &&
              (subjectNames === null || subjectNames.includes(test.subjectName)))
            .map(test => String(test.id));
          productChoice.querySelectorAll('input[name="accessTests"]')
            .forEach(test => {
              if (test.dataset.productId === input.value) test.checked = testIds.includes(test.value);
            });
        }
      });

      const dateGrant = userGrants[0];
      document.getElementById("access-start").value = toDateInputValue(dateGrant.start);
      document.getElementById("access-validity").value = String(dateGrant.validity);
      updateAccessExpiryPreview();
      document.getElementById("access-products-dropdown").open = true;
      document.getElementById("access-products-summary").textContent =
        `${grantsByProduct.size} product${grantsByProduct.size === 1 ? "" : "s"} selected`;
      return true;
    }

    async function openAccessModal(userId = null) {
      editingAccessUserId = userId;
      document.getElementById("access-form").reset();
      document.getElementById("access-submit-button").disabled = true;
      document.getElementById("access-modal-title").textContent =
        editingAccessUserId ? "Edit Course Product Access" : "Grant Course Product Access";
      document.getElementById("access-modal-description").textContent = editingAccessUserId
        ? "Update this student's product access. Uncheck products or assessments to remove that access."
        : "Choose a complete plan or select any number of individual products. Question Bank products are available here automatically.";
      document.getElementById("access-submit-button").textContent =
        editingAccessUserId ? "Save Changes" : "Grant Access";
      document.getElementById("access-plans-dropdown").closest(".form-field").hidden = Boolean(editingAccessUserId);
      document.getElementById("access-students-dropdown").open = false;
      document.getElementById("access-students-summary").textContent = "Choose students";
      document.getElementById("access-student-options").textContent = "Loading App users…";
      document.getElementById("access-plans-dropdown").open = false;
      document.getElementById("access-products-dropdown").open = false;
      document.getElementById("access-plans-summary").textContent = "Choose complete plans";
      document.getElementById("access-products-summary").textContent = "Choose individual products (optional)";
      document.getElementById("access-plan-options").textContent = "Loading plans and products…";
      document.getElementById("access-product-options").textContent = "Loading products…";
      document.getElementById("access-start").value = daysAgo(0);
      document.getElementById("access-validity").value = "365";
      updateAccessExpiryPreview();
      document.getElementById("access-modal").classList.add("is-open");
      document.body.style.overflow = "hidden";
      document.getElementById("access-students-dropdown").querySelector("summary").focus();
      const productLoad = refreshQuestionBankProducts()
        .then(() => null)
        .catch(error => error);
      try {
        students = await loadAdminAppUsers(window);
        renderAccessStudentOptions();
      } catch (error) {
        students = [];
        document.getElementById("access-student-options").textContent = "Unable to load App users";
        console.error("Could not load App users for product access.", error);
        showToast(`Could not load App users: ${error.message}`);
      }
      const productError = await productLoad;
      if (productError) {
        console.error("Could not load Question Bank products for product access.", productError);
        renderAccessProductOptions();
        document.getElementById("access-plan-options").textContent =
          "Unable to load product details for plans. Close and reopen this dialog to retry.";
        showToast(`Could not load Question Bank products: ${productError.message}`);
      } else {
        renderAccessProductOptions();
        renderAccessPlanOptions();
        if (!editingAccessUserId || populateAccessEdit(editingAccessUserId)) {
          document.getElementById("access-submit-button").disabled = false;
        }
      }
    }
    document.getElementById("access-form").addEventListener("input", event => {
      if (event.target.matches("#access-start, #access-validity")) updateAccessExpiryPreview();
    });
    document.getElementById("access-form").addEventListener("change", event => {
      if (event.target.matches("#access-start, #access-validity")) {
        updateAccessExpiryPreview();
        return;
      }
      if (!event.target.matches('input[name="accessStudents"], input[name="accessPlans"], input[name="accessProducts"]')) return;
      const selectedStudentCount = document.querySelectorAll('#access-student-options input[name="accessStudents"]:checked').length;
      const selectedPlanCount = document.querySelectorAll('#access-plan-options input[name="accessPlans"]:checked').length;
      const selectedProductCount = document.querySelectorAll('#access-product-options input[name="accessProducts"]:checked').length;
      document.getElementById("access-students-summary").textContent = selectedStudentCount
        ? `${selectedStudentCount} student${selectedStudentCount === 1 ? "" : "s"} selected`
        : "Choose students";
      document.getElementById("access-plans-summary").textContent = selectedPlanCount
        ? `${selectedPlanCount} plan${selectedPlanCount === 1 ? "" : "s"} selected`
        : "Choose complete plans";
      document.getElementById("access-products-summary").textContent = selectedProductCount
        ? `${selectedProductCount} product${selectedProductCount === 1 ? "" : "s"} selected`
        : "Choose individual products (optional)";
    });
    function renderPlanProductChips() {
      const container = document.getElementById("plan-product-chips");
      const selectedProducts = selectedPlanProductIds.map(id => getProduct(id)).filter(Boolean);
      container.innerHTML = selectedProducts.length
        ? selectedProducts.map(product => {
          if (!product.subjects && !product.fromQuestionBank) {
            return `<div class="plan-product-entry"><span class="plan-product-chip">${escapeHtml(product.name)}<button type="button" data-remove-plan-product="${escapeHtml(product.id)}" aria-label="Remove ${escapeHtml(product.name)} from plan">×</button></span></div>`;
          }
          const selectedSubjects = selectedPlanSubjects[product.id] || [];
          const allSubjectsSelected = product.subjects && selectedSubjects.length === product.subjects.length;
          const selectedTests = selectedPlanTests[product.id] || [];
          const allTestsSelected = product.fromQuestionBank && product.tests.length > 0 && selectedTests.length === product.tests.length;
          return `<div class="plan-product-entry" data-plan-product-entry="${escapeHtml(product.id)}">
            <span class="plan-product-chip">${escapeHtml(product.name)}<button type="button" data-remove-plan-product="${escapeHtml(product.id)}" aria-label="Remove ${escapeHtml(product.name)} from plan">×</button></span>
            ${product.subjects ? `<label class="plan-subject-toggle"><input type="checkbox" data-select-all-subjects="${escapeHtml(product.id)}" ${allSubjectsSelected ? "checked" : ""}> Include all ${product.subjects.length} subjects</label>
            <div class="plan-subject-options"${allSubjectsSelected ? " hidden" : ""}>${product.subjects.map((subject, index) => `
              <label class="subject-choice"><input type="checkbox" data-plan-subject="${escapeHtml(product.id)}" value="${escapeHtml(subject)}" id="plan-subject-${escapeHtml(product.id)}-${index}" ${selectedSubjects.includes(subject) ? "checked" : ""}> ${escapeHtml(subject)}</label>`).join("")}</div>
            <span class="form-hint">${allSubjectsSelected ? `All ${product.subjects.length} subjects included` : `${selectedSubjects.length} subject${selectedSubjects.length === 1 ? "" : "s"} selected`}</span>` : ""}
            ${product.fromQuestionBank ? `<label class="plan-subject-toggle"><input type="checkbox" data-select-all-tests="${escapeHtml(product.id)}" ${allTestsSelected ? "checked" : ""} ${product.tests.length ? "" : "disabled"}> Enable all ${product.tests.length} tests</label>
            <div class="plan-subject-options plan-test-options">${product.tests.map((test, index) => `
              <label class="subject-choice"><input type="checkbox" data-plan-test="${escapeHtml(product.id)}" value="${escapeHtml(test.id)}" id="plan-test-${escapeHtml(product.id)}-${index}" ${selectedTests.includes(test.id) ? "checked" : ""}> ${escapeHtml(test.title)}</label>`).join("") || '<span class="form-hint">No tests have been created for this product.</span>'}</div>
            <span class="form-hint">${allTestsSelected ? `All ${product.tests.length} tests enabled` : `${selectedTests.length} of ${product.tests.length} tests enabled`}</span>` : ""}
          </div>`;
        }).join("")
        : '<span class="plan-product-empty">No products added yet.</span>';
    }
    function renderPricingOptions(options) {
      const container = document.getElementById("plan-pricing-options");
      container.innerHTML = options.map((option, index) => `
        <div class="plan-pricing-row">
          <label>Duration (months)<input class="form-control" type="number" min="1" step="1" required data-pricing-months value="${escapeHtml(option.months)}"></label>
          <label>Actual Price (₹)<input class="form-control" type="number" min="0" step="1" required data-pricing-actual-price value="${option.actualPrice === "" ? "" : escapeHtml(option.actualPrice)}"></label>
          <label>Offer Price (₹)<input class="form-control" type="number" min="0" step="1" required data-pricing-offer-price value="${option.offerPrice === "" ? "" : escapeHtml(option.offerPrice)}"></label>
          <button class="button button-secondary" type="button" data-remove-duration="${index}" aria-label="Remove duration row" ${options.length === 1 ? "disabled" : ""}>Remove</button>
        </div>`).join("");
      syncPricingFields();
    }
    function readPricingOptions() {
      return Array.from(document.querySelectorAll("#plan-pricing-options .plan-pricing-row")).map(row => ({
        months: row.querySelector("[data-pricing-months]").value,
        actualPrice: row.querySelector("[data-pricing-actual-price]").value,
        offerPrice: row.querySelector("[data-pricing-offer-price]").value
      }));
    }
    function syncPricingFields() {
      const firstOption = readPricingOptions()
        .map(option => ({ months: Number(option.months), price: Number(option.offerPrice) }))
        .filter(option => Number.isInteger(option.months) && option.months > 0)
        .sort((a, b) => a.months - b.months)[0];
      const form = document.getElementById("fee-form");
      const months = firstOption?.months;
      const price = firstOption?.price;
      form.elements.baseFee.value = Number.isFinite(price) ? String(price) : "0";
      form.elements.validity.value = Number.isInteger(months) && months > 0 ? String(months * 30) : "30";
    }
    async function openFeeForm(plan = null) {
      try {
        await refreshQuestionBankProducts();
      } catch (error) {
        console.error("Could not load Question Bank products for fee plan selection.", error);
        showToast(`Question Bank products could not be loaded: ${error.message}`);
        return;
      }
      syncQuestionBankProducts();
      editingPlanId = plan ? plan.id : null;
      removedPricingMonths = new Set();
      const form = document.getElementById("fee-form");
      form.reset();
      document.getElementById("fee-product").innerHTML = `<option value="">Choose a product to add</option>${products.map(item => `<option value="${escapeHtml(item.id)}" ${item.status === "Inactive" ? "disabled" : ""}>${escapeHtml(item.name)}${item.fromQuestionBank ? " · Question Bank" : ""}${item.status === "Inactive" ? " · Inactive" : ""}</option>`).join("")}`;
      document.getElementById("fee-modal-title").textContent = plan ? "Edit Fee Plan" : "Create Fee Plan";
      document.getElementById("fee-modal-description").textContent = plan ? "Update the plan description, included products, and duration-based prices." : "Describe the plan, add included products, and set actual and offer prices for each duration.";
      document.getElementById("fee-save-button").textContent = plan ? "Save Changes" : "Create Fee Plan";
      if (plan) {
        form.elements.planName.value = plan.name;
        form.elements.description.value = plan.description || "";
        form.elements.baseFee.value = plan.baseFee || 0;
        form.elements.validity.value = plan.validity || 90;
        form.elements.paymentMode.value = plan.paymentMode === "One-time" ? "One-time payment" : plan.paymentMode;
        form.elements.status.value = plan.status;
        selectedPlanProductIds = [...plan.productIds];
        selectedPlanSubjects = Object.fromEntries(plan.productIds.filter(id => getProduct(id)?.subjects).map(id => [id, [...planSubjectsFor(plan, id)]]));
        selectedPlanTests = Object.fromEntries(plan.productIds.filter(id => getProduct(id)?.fromQuestionBank).map(id => [id, planTestsFor(plan, id).map(test => test.id)]));
      } else {
        form.elements.planName.value = "";
        form.elements.description.value = "";
        form.elements.baseFee.value = "0";
        form.elements.validity.value = "90";
        form.elements.paymentMode.value = "One-time payment";
        form.elements.status.value = "Draft";
        selectedPlanProductIds = [];
        selectedPlanSubjects = {};
        selectedPlanTests = {};
      }
      renderPricingOptions(plan ? pricingOptionsFor(plan) : [
        { months: 3, actualPrice: "", offerPrice: "" },
        { months: 6, actualPrice: "", offerPrice: "" },
        { months: 12, actualPrice: "", offerPrice: "" }
      ]);
      renderPlanProductChips();
      document.getElementById("fee-product").value = "";
      syncPricingFields();
      document.getElementById("fee-modal").classList.add("is-open");
      document.body.style.overflow = "hidden";
      document.getElementById("fee-plan-name").focus();
    }
    function previewFeePlan(plan) {
      const pricingOptions = pricingOptionsFor(plan);
      const details = [
        ["Plan", plan.name],
        ["Description", plan.description || "—"],
        ["Included products", plan.productIds.map(id => {
          const product = getProduct(id);
          if (!product) return "";
          const tests = planTestsFor(plan, id);
          return `${product.name}${product.fromQuestionBank ? ` (${tests.map(test => test.title).join(", ") || "No tests enabled"})` : ""}`;
        }).filter(Boolean).join(", ") || "No products added"],
        ["Durations and prices", pricingOptions.map(option => `${option.months} months · Actual ${formatRupees(option.actualPrice)} · Offer ${formatRupees(option.offerPrice)}`).join(", ")],
        ["Payment model", plan.paymentMode],
        ["Status", plan.status]
      ];
      document.getElementById("preview-title").textContent = plan.name;
      document.getElementById("fee-preview-details").innerHTML = details.map(([label, value]) => `<div class="detail-item"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
      const firstOption = pricingOptions[0];
      document.getElementById("preview-base").textContent = formatRupees(firstOption.actualPrice, 2);
      document.getElementById("preview-discount").textContent = formatRupees(firstOption.actualPrice - firstOption.offerPrice, 2);
      document.getElementById("preview-final").textContent = formatRupees(firstOption.offerPrice);
      document.getElementById("preview-modal").classList.add("is-open");
      document.body.style.overflow = "hidden";
    }
    function openTransaction(transaction) {
      selectedTransactionId = transaction.id;
      const purchasedPlan = getPlan(transaction.productId);
      const details = [
        ["Transaction ID", transaction.id], ["Gateway reference", transaction.gatewayReference],
        ["Date & time", formatDateTime(transaction.date)], ["Student", `${transaction.student} · ${transaction.studentId}`],
        ["Product", transaction.product], ["Payment method", transaction.paymentMethod],
        ["Transaction status", transaction.status], ["Fee plan validity", `${purchasedPlan?.validity || getProduct(transaction.productId)?.validity || productValidity(transaction.product)} days`],
        ...(purchasedPlan ? [["Plan products", purchasedPlan.productIds.map(id => getProduct(id)?.name).filter(Boolean).join(", ")]] : [])
      ];
      document.getElementById("transaction-title").textContent = `Transaction ${transaction.id}`;
      document.getElementById("transaction-details").innerHTML = details.map(([label, value]) => `<div class="detail-item"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
      document.getElementById("transaction-breakdown").innerHTML = `
        <div class="calculation-row"><span>Base fee</span><strong>${formatRupees(transaction.baseFee, 2)}</strong></div>
        <div class="calculation-row"><span>Discount (${transaction.discountPercent}%)</span><strong>−${formatRupees(transaction.discountAmount, 2)}</strong></div>
        <div class="calculation-row"><span>Taxes</span><strong>${formatRupees(transaction.tax, 2)}</strong></div>
        <div class="calculation-row total"><span>Amount charged</span><strong>${formatRupees(transaction.amount)}</strong></div>
        <div class="calculation-row"><span>Refund history</span><strong>${transaction.refundHistory.length ? transaction.refundHistory.map(refund => `${formatRupees(refund.amount)} on ${formatDate(refund.date)} · ${escapeHtml(refund.reference)}`).join("<br>") : "No refunds recorded"}</strong></div>`;
      const relatedEntitlements = entitlements.filter(item => item.studentId === transaction.studentId && (
        purchasedPlan ? item.planName?.split(", ").includes(purchasedPlan.name) : item.productId === transaction.productId
      ));
      const entitlementDetails = relatedEntitlements.length
        ? [["Entitlements", relatedEntitlements.map(item => `${item.product} · ${item.status} · expires ${formatDate(entitlementExpiry(item))}`).join("; ")]]
        : [["Purchased product", transaction.product], ["Entitlement status", transaction.entitlementStatus], ["Access rule", "Grant only after verified successful payment"]];
      document.getElementById("transaction-entitlement").innerHTML = entitlementDetails.map(([label, value]) => `<div class="detail-item"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
      document.getElementById("transaction-modal").classList.add("is-open");
      document.body.style.overflow = "hidden";
      document.querySelector("#transaction-modal [data-close-modal]").focus();
    }
    function clearSummaryValues() {
      document.getElementById("summary-revenue").textContent = "—";
      document.getElementById("summary-success").textContent = "—";
      document.getElementById("summary-pending").textContent = "—";
      document.getElementById("summary-pending-amount").textContent = "₹—";
      document.getElementById("summary-entitlements").textContent = "—";
    }
    async function updateSummary() {
      const requestId = ++summaryRequestId;
      const range = document.getElementById("date-range").value;
      const from = document.getElementById("date-from").value;
      const to = document.getElementById("date-to").value;
      if (range === "custom" && (!from || !to)) {
        clearSummaryValues();
        document.getElementById("summary-revenue-meta").textContent = "Choose a date range";
        document.getElementById("summary-success-meta").textContent = "Choose a date range";
        return;
      }
      if (range === "custom" && from > to) {
        clearSummaryValues();
        return;
      }

      clearSummaryValues();
      try {
        const summary = await loadAdminPaymentSummary({ range, from, to }, window);
        if (requestId !== summaryRequestId) return;
        const periodLabel = range === "all" ? "All recorded time" : "Selected period";
        document.getElementById("summary-revenue").textContent = formatRupees(summary.revenue);
        document.getElementById("summary-revenue-meta").textContent = `Captured payments · ${periodLabel.toLowerCase()}`;
        document.getElementById("summary-success").textContent = summary.successfulPayments.toLocaleString("en-IN");
        document.getElementById("summary-success-meta").textContent = `Captured · ${periodLabel.toLowerCase()}`;
        document.getElementById("summary-pending").textContent = summary.pendingPayments.toLocaleString("en-IN");
        document.getElementById("summary-pending-amount").textContent = formatRupees(summary.pendingAmount);
        document.getElementById("summary-entitlements").textContent = summary.activePaidEntitlements.toLocaleString("en-IN");
      } catch (error) {
        if (requestId !== summaryRequestId) return;
        console.error("Could not load live payment summary.", error);
        showToast(`Live payment summary could not be loaded: ${error.message}`);
      }
    }

    document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => setTab(button.dataset.tab)));
    document.querySelectorAll("[data-tab-jump]").forEach(button => button.addEventListener("click", () => setTab(button.dataset.tabJump)));
    document.getElementById("date-range").addEventListener("change", event => {
      document.getElementById("custom-dates").hidden = event.target.value !== "custom";
      updateSummary();
      renderChart();
      renderRecentTransactions();
      if (activeTab === "transactions") { transactionPage = 1; renderTransactions(); }
    });
    ["date-from", "date-to"].forEach(id => document.getElementById(id).addEventListener("change", () => {
      const from = document.getElementById("date-from").value;
      const to = document.getElementById("date-to").value;
      if (from && to && from > to) { showToast("The end date must be on or after the start date."); return; }
      updateSummary();
      renderChart();
      renderRecentTransactions();
      if (activeTab === "transactions") { transactionPage = 1; renderTransactions(); }
    }));
    document.getElementById("chart-metric").addEventListener("change", renderChart);
    document.getElementById("global-search").addEventListener("input", () => {
      syncQuestionBankProducts();
      renderFees();
      renderAccessTable();
      renderRecentTransactions();
      transactionPage = 1;
      renderTransactions();
    });
    document.getElementById("add-plan-duration").addEventListener("click", () => {
      const options = readPricingOptions();
      options.push({ months: "", actualPrice: "", offerPrice: "" });
      renderPricingOptions(options);
      document.getElementById("plan-pricing-options").lastElementChild.querySelector("[data-pricing-months]").focus();
    });
    document.getElementById("plan-pricing-options").addEventListener("click", event => {
      const button = event.target.closest("[data-remove-duration]");
      if (!button) return;
      const options = readPricingOptions();
      if (options.length <= 1) return;
      const index = Number(button.dataset.removeDuration);
      const removedOption = options[index];
      if (editingPlanId && Number.isInteger(Number(removedOption?.months))) {
        removedPricingMonths.add(Number(removedOption.months));
      }
      options.splice(index, 1);
      renderPricingOptions(options);
      syncPricingFields();
    });
    document.getElementById("fee-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const planName = form.elements.planName.value.trim();
      const pricingOptions = readPricingOptions().map(option => ({
        months: Number(option.months),
        actualPrice: Number(option.actualPrice),
        offerPrice: Number(option.offerPrice),
        price: Number(option.offerPrice)
      })).sort((a, b) => a.months - b.months);
      if (!planName) {
        showToast("Enter a plan name.");
        return;
      }
      if (!pricingOptions.length || pricingOptions.some(option => !Number.isInteger(option.months) || option.months < 1 || !Number.isFinite(option.actualPrice) || option.actualPrice < 0 || !Number.isFinite(option.offerPrice) || option.offerPrice < 0)) {
        showToast("Enter a valid duration, actual price, and offer price for each option.");
        return;
      }
      if (pricingOptions.some(option => option.offerPrice > option.actualPrice)) {
        showToast("Offer price cannot be greater than actual price.");
        return;
      }
      if (new Set(pricingOptions.map(option => option.months)).size !== pricingOptions.length) {
        showToast("Each duration must be unique.");
        return;
      }
      const existing = editingPlanId ? getPlan(editingPlanId) : null;
      if (!selectedPlanProductIds.length) {
        showToast("Add at least one product to this plan.");
        return;
      }
      if (selectedPlanProductIds.some(id => getProduct(id)?.subjects && !selectedPlanSubjects[id]?.length)) {
        showToast("Select at least one subject for each subject-based product.");
        return;
      }
      if (form.elements.status.value === "Published" && pricingOptions.some(option => option.actualPrice <= 0 || option.offerPrice <= 0)) {
        showToast("Set both prices above ₹0 for every duration before publishing this plan.");
        return;
      }
      if (plans.some(item => item.name.toLowerCase() === planName.toLowerCase() && item.id !== editingPlanId)) {
        showToast("A plan already exists with that name.");
        return;
      }
      const plan = {
        ...(existing ? { id: existing.id } : {}),
        name: planName,
        description: form.elements.description.value.trim(),
        productIds: [...selectedPlanProductIds],
        productSubjects: Object.fromEntries(selectedPlanProductIds
          .filter(id => getProduct(id)?.subjects)
          .map(id => [id, [...(selectedPlanSubjects[id] || [])]])),
        productTests: Object.fromEntries(selectedPlanProductIds
          .filter(id => getProduct(id)?.fromQuestionBank)
          .map(id => [id, [...(selectedPlanTests[id] || [])]])),
        pricingOptions,
          deletedPricingMonths: Array.from(removedPricingMonths)
            .filter(month => !pricingOptions.some(option => option.months === month)),
        baseFee: pricingOptions[0].offerPrice,
        discount: 0,
        validity: pricingOptions[0].months * 30,
        paymentMode: form.elements.paymentMode.value === "One-time payment" ? "One-time" : form.elements.paymentMode.value,
        activation: "After payment verification",
        status: form.elements.status.value
      };
      let savedPlan;
      try {
        savedPlan = await saveAdminFeePlan(plan, window);
      } catch (error) {
        console.error("Could not save fee plan to the database.", error);
        showToast(error.message);
        return;
      }
      const existingIndex = existing ? plans.indexOf(existing) : -1;
      if (existingIndex >= 0) plans[existingIndex] = savedPlan;
      else plans.unshift(savedPlan);
      closeModals();
      renderFees();
      renderChart();
      setTab("fees");
      showToast(existing ? `${savedPlan.name} updated.` : `${savedPlan.name} created.`);
      editingPlanId = null;
      selectedPlanProductIds = [];
    });
    document.getElementById("add-plan-product").addEventListener("click", () => {
      const select = document.getElementById("fee-product");
      const product = getProduct(select.value);
      if (!product) {
        showToast("Choose a course product to add to this plan.");
        return;
      }
      if (selectedPlanProductIds.includes(product.id)) {
        showToast(`${product.name} is already in this plan.`);
        return;
      }
      selectedPlanProductIds.push(product.id);
      if (product.subjects) selectedPlanSubjects[product.id] = [...product.subjects];
      if (product.fromQuestionBank) selectedPlanTests[product.id] = product.tests.map(test => test.id);
      select.value = "";
      renderPlanProductChips();
    });
    document.getElementById("plan-product-chips").addEventListener("change", event => {
      const allToggle = event.target.closest("[data-select-all-subjects]");
      if (allToggle) {
        const product = getProduct(allToggle.dataset.selectAllSubjects);
        if (!product?.subjects) return;
        selectedPlanSubjects[product.id] = allToggle.checked ? [...product.subjects] : [];
        renderPlanProductChips();
        return;
      }
      const subjectToggle = event.target.closest("[data-plan-subject]");
      if (subjectToggle) {
        const productId = subjectToggle.dataset.planSubject;
        const selection = new Set(selectedPlanSubjects[productId] || []);
        if (subjectToggle.checked) selection.add(subjectToggle.value);
        else selection.delete(subjectToggle.value);
        selectedPlanSubjects[productId] = getProduct(productId).subjects.filter(subject => selection.has(subject));
        renderPlanProductChips();
        return;
      }
      const selectAllTests = event.target.closest("[data-select-all-tests]");
      if (selectAllTests) {
        const product = getProduct(selectAllTests.dataset.selectAllTests);
        selectedPlanTests[product.id] = selectAllTests.checked ? product.tests.map(test => test.id) : [];
        renderPlanProductChips();
        return;
      }
      const testToggle = event.target.closest("[data-plan-test]");
      if (testToggle) {
        const productId = testToggle.dataset.planTest;
        const selection = new Set(selectedPlanTests[productId] || []);
        if (testToggle.checked) selection.add(testToggle.value);
        else selection.delete(testToggle.value);
        selectedPlanTests[productId] = getProduct(productId).tests.filter(test => selection.has(test.id)).map(test => test.id);
        renderPlanProductChips();
      }
    });
    document.getElementById("plan-product-chips").addEventListener("click", event => {
      const button = event.target.closest("[data-remove-plan-product]");
      if (!button) return;
      selectedPlanProductIds = selectedPlanProductIds.filter(id => id !== button.dataset.removePlanProduct);
      delete selectedPlanSubjects[button.dataset.removePlanProduct];
      delete selectedPlanTests[button.dataset.removePlanProduct];
      renderPlanProductChips();
    });
    document.getElementById("fee-rows").addEventListener("click", async event => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const plan = getPlan(button.dataset.id);
      if (!plan) return;
      if (button.dataset.action !== "more-fee") {
        closeFeeMenus();
      }
      if (button.dataset.action === "more-fee") {
        const menu = document.querySelector(`[data-fee-menu="${plan.id}"]`);
        const open = menu.hidden;
        closeFeeMenus();
        if (open) {
          menu.hidden = false;
          button.setAttribute("aria-expanded", "true");
          positionFeeMenu(menu, button);
        }
      } else if (button.dataset.action === "edit-fee") openFeeForm(plan);
      else if (button.dataset.action === "preview-fee") previewFeePlan(plan);
      else if (button.dataset.action === "toggle-fee") {
        if (plan.status !== "Published" && (
          !plan.productIds.length ||
          plan.pricingOptions.some(option => option.actualPrice <= 0 || option.offerPrice <= 0)
        )) {
          showToast("Add products and set both prices above ₹0 for every duration before publishing this plan.");
          return;
        }
        const updatedPlan = {
          ...plan,
          status: plan.status === "Published" ? "Draft" : "Published",
        };
        let savedPlan;
        try {
          savedPlan = await saveAdminFeePlan(updatedPlan, window);
        } catch (error) {
          console.error("Could not update fee plan status in the database.", error);
          showToast(error.message);
          return;
        }
        plans[plans.indexOf(plan)] = savedPlan;
        renderFees(); renderChart();
        showToast(`${savedPlan.name} is now ${savedPlan.status.toLowerCase()}.`);
      } else if (button.dataset.action === "delete-fee") {
        if (!await requestAdminConfirmation(`Delete ${plan.name} and its pricing rows?`)) return;
        try {
          await deleteAdminFeePlan(plan.id, window);
        } catch (error) {
          console.error("Could not delete fee plan from the database.", error);
          showToast(error.message);
          return;
        }
        plans.splice(plans.indexOf(plan), 1);
        renderFees(); renderChart();
        showToast(`${plan.name} deleted.`);
      }
    });
    document.getElementById("access-search").addEventListener("input", renderAccessTable);
    document.getElementById("access-status-filter").addEventListener("change", renderAccessTable);
    document.getElementById("access-product-options").addEventListener("change", event => {
      if (event.target.matches('input[name="accessProducts"]')) {
        event.target.closest(".product-choice").querySelectorAll("details").forEach(details => {
          details.open = event.target.checked;
        });
        return;
      }
      if (event.target.matches('input[name="accessTests"]')) {
        const selectedCount = event.target.closest("details").querySelectorAll('input[name="accessTests"]:checked').length;
        event.target.closest("details").querySelector("summary").textContent = selectedCount
          ? `Assessments (${selectedCount} selected)`
          : "Assessments";
      }
    });
    document.getElementById("access-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const isEditing = Boolean(editingAccessUserId);
      const selectedStudents = Array.from(form.querySelectorAll('input[name="accessStudents"]:checked'))
        .map(input => students.find(item => String(item.id) === input.value))
        .filter(Boolean);
      const selectedPlans = Array.from(form.querySelectorAll('input[name="accessPlans"]:checked'))
        .map(input => getPlan(input.value))
        .filter(Boolean);
      const directlySelectedProducts = Array.from(form.querySelectorAll('input[name="accessProducts"]:checked'))
        .map(input => getProduct(input.value))
        .filter(Boolean);
      if (!selectedStudents.length || (!editingAccessUserId && !selectedPlans.length && !directlySelectedProducts.length)) {
        showToast(editingAccessUserId
          ? "The student selection is missing."
          : "Select at least one student and one course product or plan.");
        return;
      }
      if (editingAccessUserId && selectedStudents.some(student => String(student.id) !== editingAccessUserId)) {
        showToast("Only the selected student's access can be edited here.");
        return;
      }
      const grantedProducts = new Map();
      selectedPlans.forEach(plan => plan.productIds.forEach(productId => {
        const product = getProduct(productId);
        if (!product) return;
        const grant = grantedProducts.get(product.id) || { product, planNames: new Set(), viaPlan: true, directSelected: false, subjects: new Set(), testIds: new Set() };
        grant.planNames.add(plan.name);
        grant.viaPlan = true;
        planSubjectsFor(plan, productId).forEach(subject => grant.subjects.add(subject));
        planTestsFor(plan, productId).forEach(test => grant.testIds.add(test.id));
        grantedProducts.set(product.id, grant);
      }));
      directlySelectedProducts.forEach(product => {
        const grant = grantedProducts.get(product.id) || { product, planNames: new Set(), viaPlan: false, directSelected: true, subjects: new Set(), testIds: new Set() };
        grant.directSelected = true;
        const selectedTestIds = Array.from(form.querySelectorAll('input[name="accessTests"]:checked'))
          .filter(input => input.dataset.productId === product.id)
          .map(input => input.value);
        (selectedTestIds.length || isEditing ? selectedTestIds : product.tests?.map(test => test.id) || [])
          .forEach(testId => grant.testIds.add(testId));
        grantedProducts.set(product.id, grant);
      });
      const grants = Array.from(grantedProducts.values()).map(grant => {
        const subjects = grant.product.subjects
          ? grant.product.subjects.filter(subject => grant.subjects.has(subject))
          : [];
        const subjectNames = grant.viaPlan && grant.product.subjects &&
          subjects.length < grant.product.subjects.length
          ? subjects
          : null;
        const testIds = grant.product.tests
          ? grant.product.tests.filter(test => grant.testIds.has(test.id)).map(test => test.id)
          : [];
        return {
          ...grant,
          subjects,
          subjectNames,
          testIds: grant.product.tests?.length && testIds.length < grant.product.tests.length ? testIds : null,
          tests: grant.product.tests?.filter(test => grant.testIds.has(test.id)).map(test => test.title) || []
        };
      });
      const start = form.elements.start.value;
      const validity = Number(form.elements.validity.value);
      const startsAt = new Date(`${start}T00:00:00`).toISOString();
      const submitButton = form.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      let savedGrants;
      try {
        const productGrants = grants.map(grant => ({
            productId: grant.product.id,
            subjectNames: grant.subjectNames,
            testIds: grant.testIds,
          }));
        if (isEditing) {
          await updateAdminProductAccessGrants(editingAccessUserId, {
            productGrants,
            startsAt,
            validityDays: validity,
          }, window);
        } else {
          savedGrants = await createAdminProductAccessGrants({
            userIds: selectedStudents.map(student => String(student.id)),
            productGrants,
            startsAt,
            validityDays: validity,
          }, window);
        }
      } catch (error) {
        console.error(isEditing ? "Could not update product access grants." : "Could not save product access grants.", error);
        showToast(error.message);
        return;
      } finally {
        submitButton.disabled = false;
      }
      closeModals();
      await reloadAccessGrants();
      showToast(isEditing
        ? `Access updated for ${selectedStudents[0].name || "student"}; ${grants.length} product${grants.length === 1 ? "" : "s"} remain enabled.`
        : `Free access granted for ${grants.length} product${grants.length === 1 ? "" : "s"} to ${selectedStudents.length} student${selectedStudents.length === 1 ? "" : "s"} until ${formatDate(savedGrants.validUntil)}.`);
    });
    document.getElementById("access-rows").addEventListener("click", async event => {
      const button = event.target.closest("[data-action]");
      if (button?.dataset.action === "edit-entitlement") {
        await openAccessModal(button.dataset.userId);
      }
    });
    document.getElementById("transaction-search").addEventListener("input", () => { transactionPage = 1; renderTransactions(); });
    document.getElementById("transaction-status-filter").addEventListener("change", () => { transactionPage = 1; renderTransactions(); });
    document.getElementById("transaction-pagination").addEventListener("click", event => {
      const button = event.target.closest("[data-page]");
      if (!button || button.disabled) return;
      transactionPage = Number(button.dataset.page);
      renderTransactions();
    });
    document.getElementById("recent-transaction-rows").addEventListener("click", event => {
      const button = event.target.closest("[data-action='transaction-details']");
      if (button) {
        const transaction = transactions.find(item => item.id === button.dataset.id);
        if (transaction) openTransaction(transaction);
      }
    });
    document.getElementById("all-transaction-rows").addEventListener("click", event => {
      const button = event.target.closest("[data-action='transaction-details']");
      if (button) {
        const transaction = transactions.find(item => item.id === button.dataset.id);
        if (transaction) openTransaction(transaction);
      }
    });
    document.getElementById("export-transactions").addEventListener("click", () => {
      const rows = filteredTransactions();
      if (!rows.length) { showToast("No transactions match the current filters."); return; }
      const columns = ["Transaction ID", "Gateway Reference", "Date", "Student", "Student ID", "Product", "Base Fee", "Discount Percent", "Discount Amount", "Tax", "Amount", "Payment Method", "Status", "Entitlement Status"];
      const quote = value => {
        const text = String(value ?? "");
        const safeText = /^[\u0000-\u0020]*[=+\-@]/.test(text) ? `'${text}` : text;
        return `"${safeText.replace(/"/g, '""')}"`;
      };
      const data = rows.map(item => [item.id, item.gatewayReference, item.date, item.student, item.studentId, item.product, item.baseFee, item.discountPercent, item.discountAmount, item.tax, item.amount, item.paymentMethod, item.status, item.entitlementStatus].map(quote).join(","));
      const blob = new Blob(["\uFEFF" + [columns.map(quote).join(","), ...data].join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = "fmge-transactions.csv";
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Exported ${rows.length} illustrative transaction${rows.length === 1 ? "" : "s"}.`);
    });
    document.getElementById("coupon-form").addEventListener("submit", event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const code = form.elements.code.value.trim().toUpperCase();
      if (coupons.some(coupon => coupon.code.toUpperCase() === code)) {
        form.elements.code.setCustomValidity("This coupon code already exists.");
        form.elements.code.reportValidity();
        form.elements.code.addEventListener("input", () => form.elements.code.setCustomValidity(""), { once: true });
        return;
      }
      const product = getProduct(form.elements.product.value);
      if (!product) { showToast("Select a valid product for the coupon."); return; }
      coupons.unshift({ code, discount: Number(form.elements.discount.value), product: product.name, expiry: form.elements.expiry.value, redemptions: 0, status: "Published" });
      closeModals();
      renderCoupons();
      showToast(`Coupon ${code} created in this preview.`);
    });
    document.getElementById("coupon-rows").addEventListener("click", event => {
      const button = event.target.closest("[data-action='toggle-coupon']");
      if (!button) return;
      const coupon = coupons.find(item => item.code === button.dataset.code);
      if (!coupon) return;
      coupon.status = coupon.status === "Published" ? "Draft" : "Published";
      renderCoupons();
      showToast(`${coupon.code} is now ${coupon.status.toLowerCase()} in this preview.`);
    });
    document.querySelectorAll("[data-action='create-fee']").forEach(button => button.addEventListener("click", () => {
      openFeeForm();
    }));
    document.querySelectorAll("[data-action='grant-access']").forEach(button => button.addEventListener("click", () => openAccessModal()));
    document.querySelectorAll("[data-action='create-coupon']").forEach(button => button.addEventListener("click", () => {
      const form = document.getElementById("coupon-form");
      form.reset();
      syncQuestionBankProducts();
      setSelectOptions(document.getElementById("coupon-product"), products.map(product => ({ value: product.id, label: product.name })), "Choose a product");
      document.getElementById("coupon-expiry").value = daysAgo(-30);
      document.getElementById("coupon-modal").classList.add("is-open");
      document.body.style.overflow = "hidden";
      document.getElementById("coupon-code").focus();
    }));
    document.querySelectorAll("[data-close-modal]").forEach(button => button.addEventListener("click", closeModals));
    document.querySelectorAll(".modal-backdrop").forEach(backdrop => backdrop.addEventListener("click", event => { if (event.target === backdrop) closeModals(); }));
    document.addEventListener("click", event => {
      if (!event.target.closest(".top-action-wrap")) {
        document.getElementById("notification-popover").hidden = true;
        document.getElementById("notification-button").setAttribute("aria-expanded", "false");
      }
      if (!event.target.closest(".more-wrap")) {
        closeFeeMenus();
      }
    });
    document.addEventListener("scroll", closeFeeMenus, true);
    window.addEventListener("resize", closeFeeMenus);
    document.getElementById("notification-button").addEventListener("click", () => {
      const popover = document.getElementById("notification-popover");
      const open = popover.hidden;
      popover.hidden = !open;
      document.getElementById("notification-button").setAttribute("aria-expanded", String(open));
      if (open) {
        document.getElementById("notification-count").hidden = true;
        document.getElementById("notification-button").setAttribute("aria-label", "Notifications, no unread alerts");
      }
    });
    document.addEventListener("keydown", event => { if (event.key === "Escape") closeModals(); });

    renderFees();
    renderAccessTable();
    reloadAccessGrants();
    renderRecentTransactions();
    renderCoupons();
    updateSummary();
    renderChart();
    refreshQuestionBankProducts()
      .catch(error => {
        console.error("Could not load Question Bank products for fee plans.", error);
        showToast(`Question Bank products could not be loaded: ${error.message}`);
      });
    reloadFeePlans()
      .then(() => renderAccessTable())
      .catch(error => {
        console.error("Could not load fee plans from the database.", error);
        plansLoaded = true;
        plansLoadError = error.message;
        renderFees();
        showToast(error.message);
      });
}
