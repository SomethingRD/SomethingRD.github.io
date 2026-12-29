document.addEventListener("click", function(event) {
  const clickedBtn = event.target.closest(".topbar_menu_collapsible");
  if (!clickedBtn) return;

  const content = clickedBtn.nextElementSibling;
  const parentContainer = clickedBtn.parentElement;
  const overlay = document.getElementById("overlay3");
  const wasActive = clickedBtn.classList.contains("active");

  closeMenuInTopbar();

  if (wasActive) return; // it was open, closeMenuInTopbar() just closed it - stop here

  clickedBtn.classList.add("active");

  content.style.maxHeight = content.scrollHeight + "px";

  overlay.style.zIndex = "9";
  overlay.style.pointerEvents = "auto";
  overlay.style.backdropFilter = "blur(5px)";
  overlay.style.backgroundColor = "rgba(0,0,0,0.5)";

  parentContainer.style.zIndex = "10";
});

function closeMenuInTopbar() {
  var coll = document.getElementsByClassName("topbar_menu_collapsible");
  for (var i = 0; i < coll.length; i++) {
    coll[i].classList.remove("active");
    coll[i].nextElementSibling.style.maxHeight = null;
    coll[i].parentElement.style.zIndex = "1";
  }
  document.getElementById("overlay3").style.pointerEvents = "none";
  document.getElementById("overlay3").style.backdropFilter = "blur(0px)";
  document.getElementById("overlay3").style.backgroundColor = "rgba(0,0,0,0)";
}

