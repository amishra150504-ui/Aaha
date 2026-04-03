(function () {
  const origin = window.location.origin;
  const customer = `${origin}/menu`;

  const customerInput = document.getElementById("customerLink");
  if (customerInput) customerInput.value = customer;

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy");
      const input = document.getElementById(targetId);
      const value = input ? input.value : customer;
      try {
        await navigator.clipboard.writeText(value);
        btn.classList.add("copied");
        btn.title = "Copied";
        setTimeout(() => btn.classList.remove("copied"), 1200);
      } catch {
        window.prompt("Copy link:", value);
      }
    });
  });

  const shareBtn = document.getElementById("shareWhatsApp");
  if (shareBtn) {
    shareBtn.onclick = () => {
      const msg = `AAHA customer menu link: ${customer}`;
      window.location.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    };
  }
})();
