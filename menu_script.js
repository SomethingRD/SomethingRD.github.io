function openMenu() {
  const main = document.getElementById("main");
  const yOrigin = main.offsetWidth / 2;
  main.style.transformOrigin = `center ${yOrigin}px`;

  document.getElementById("overlay1").style.pointerEvents = "auto";
  document.getElementById("overlay1").style.backdropFilter = "blur(5px)";
  document.getElementById("overlay1").style.backgroundColor = "rgba(0,0,0,0.5)";
  document.getElementById("Menu").style.marginLeft = "0px";
  document.getElementById("Menu").style.borderRight = "rgba(255, 255, 255, 0.25) 1px solid";
  document.getElementById("Menu").style.overflowY = "visible";
  main.style.scale = "0.9";
}

function closeMenu() {
  document.getElementById("overlay1").style.pointerEvents = "none";
  document.getElementById("overlay1").style.backdropFilter = "blur(0px)";
  document.getElementById("overlay1").style.backgroundColor = "rgba(0,0,0,0)";
  document.getElementById("Menu").style.marginLeft = "-300px";
  document.getElementById("Menu").style.borderRight = "rgba(255, 255, 255, 0.25) 0px solid";
  document.getElementById("Menu").style.overflowY = "hidden"
  document.getElementById("main").style.marginLeft = "0px";
  document.getElementById("main").style.marginRight = "0px";
  document.getElementById("main").style.scale = "1";
}

