
var coll = document.getElementsByClassName("menu_collapsible");
var i;



document.addEventListener("click", function(event) {
  const clickedBtn = event.target.closest(".menu_collapsible");
  
  if (!clickedBtn) return;

  clickedBtn.classList.toggle("active");
  var content = clickedBtn.nextElementSibling;
  
 
  var parentContainer = clickedBtn.parentElement; 
  
  if (content.style.maxHeight){
    content.style.maxHeight = null;
    
    
    parentContainer.style.zIndex = "6"; 
    
    document.getElementById("overlay2").style.pointerEvents = "none";
    document.getElementById("overlay2").style.backdropFilter = "blur(0px)";
    document.getElementById("overlay2").style.backgroundColor = "rgba(0,0,0,0)";
  } else {
    content.style.maxHeight = content.scrollHeight + "px";
    
  
    parentContainer.style.zIndex = "8"; 
    
    document.getElementById("overlay2").style.pointerEvents = "auto";
    document.getElementById("overlay2").style.backdropFilter = "blur(5px)";
    document.getElementById("overlay2").style.backgroundColor = "rgba(0,0,0,0.5)";
  }
});

function closeMenuInMenu() {
var coll = document.getElementsByClassName("menu_collapsible");
  for (var i = 0; i < coll.length; i++) {
    coll[i].classList.remove("active");
    var content = coll[i].nextElementSibling;
    if (content.style.maxHeight) {
      content.style.maxHeight = null;
      coll[i].parentElement.style.zIndex = "6";
    }
  }
  document.getElementById("overlay2").style.pointerEvents = "none";
  document.getElementById("overlay2").style.backdropFilter = "blur(0px)";
  document.getElementById("overlay2").style.backgroundColor = "rgba(0,0,0,0)";
}

