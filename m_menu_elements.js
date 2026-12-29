const menuContainer = document.getElementById("Menu");

const menuHtml = `
    <a href="https://github.com/SomethingRD/SomethingRD.github.io">Source Code</a>
    <a href="https://discord.gg/X5gBGsmqk6">Discord</a>

    <div class="menu_in_menu">
        <a type="button" class="menu_collapsible">▶︎ Personal Stuff</a>
            <div class="menu_content">
                <a href="etiquette.html">DMS Etiquette</a>
                <a href="index.html">About Me (Home)</a>
            </div>
    </div>
    <div class="menu_in_menu">
        <a type="button" class="menu_collapsible">▶︎ RD's friends sites</a>
            <div class="menu_content">
                <a href="https://melon.cgcristi.dev">Melodo's website</a>
                <a href="https://khoicookie.xo.je">KhoiCookie's website</a>
                <a href="https://truesound.neocities.org/">Zen's Corporate Site</a>
                <a href="https://www.eiskafee.pl">Crimson's orbit</a>
            </div>
    </div>
    <div class="menu_in_menu">
        <a type="button" class="menu_collapsible">▶︎ Galleries</a>
            <div class="menu_content">
                <a>Coming soon!</a>
            </div>
    </div>
`;


menuContainer.insertAdjacentHTML('beforeend', menuHtml);