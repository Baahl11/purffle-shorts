"""Fondos premium 1080x1920 para PurffleShorts (VISUAL_SOURCES=local). $0, hechos con código.
El centro (y 760-1160) queda limpio para los subtítulos. Nombre de archivo = palabra clave del search_query."""
import sys, math, random
sys.path.insert(0, "/mnt/project-files/plantillas")
from marca import *
from PIL import Image, ImageDraw, ImageFilter
W, H = 1080, 1920
OUT = "/mnt/project-files/youtube/fondos/"

def lienzo(stops): return gradient(W, H, stops).convert("RGBA")
def capa(): return Image.new("RGBA", (W, H), (0, 0, 0, 0))
def glow(img, cx, cy, r, col, a=150, blur=120):
    l = capa(); d = ImageDraw.Draw(l); d.ellipse((cx-r, cy-r, cx+r, cy+r), fill=hexrgb(col, a))
    return Image.alpha_composite(img, l.filter(ImageFilter.GaussianBlur(blur)))
def bokeh(img, col, n=40, seed=1, zona=(0, H)):
    random.seed(seed); l = capa(); d = ImageDraw.Draw(l)
    for _ in range(n):
        x, y, r = random.randint(0, W), random.randint(*zona), random.randint(6, 38)
        d.ellipse((x-r, y-r, x+r, y+r), fill=hexrgb(col, random.randint(25, 90)))
    return Image.alpha_composite(img, l.filter(ImageFilter.GaussianBlur(4)))
def rayos(img, cx, cy, col, n=18, a=40):
    l = capa(); d = ImageDraw.Draw(l)
    for i in range(n):
        ang = math.pi * (0.05 + 0.9 * i / (n-1)); L = 2600
        x1, y1 = cx + L*math.cos(ang - .025), cy + L*math.sin(ang - .025)
        x2, y2 = cx + L*math.cos(ang + .025), cy + L*math.sin(ang + .025)
        d.polygon([(cx, cy), (x1, y1), (x2, y2)], fill=hexrgb(col, a))
    return Image.alpha_composite(img, l.filter(ImageFilter.GaussianBlur(14)))
def texto(img, s, fnt, size, cx, cy, col, a=255, blur=0):
    l = capa(); d = ImageDraw.Draw(l); d.text((cx, cy), s, font=font(fnt, size), fill=hexrgb(col, a), anchor="mm")
    if blur: l = l.filter(ImageFilter.GaussianBlur(blur))
    return Image.alpha_composite(img, l)
def firma(img, m):
    return texto(img, m["handle"], m["cuerpo"], 34, W//2, H-140, m["ink"], 170)
def vineta(img):
    l = capa(); d = ImageDraw.Draw(l)
    for i in range(60):
        d.rectangle((i*4, i*4, W-i*4, H-i*4), outline=(0, 0, 0, 3))
    return Image.alpha_composite(img, l)
def guardar(img, nombre): img.convert("RGB").save(OUT + nombre + ".jpg", quality=92); print(nombre)

# ---------- FE ----------
m = MARCAS["fe"]; T, C = m["titulo"], m["cuerpo"]
def base_fe(seed):
    i = lienzo([(0, "#0F1629"), (.55, m["bg"]), (1, "#2A2340")])
    i = rayos(i, W//2, -200, m["acc2"], a=28); i = glow(i, W//2, 80, 420, m["acc"], 120)
    return bokeh(i, m["acc2"], 45, seed)
i = base_fe(1); i = texto(i, "Fiel", T, 360, W//2, 420, m["acc2"], 90, 2); i = texto(i, "Fiel", T, 360, W//2, 420, m["acc"], 210)
i = texto(i, "¿qué significa?", "Lora-400i.ttf", 64, W//2, 1380, m["ink"], 200); guardar(vineta(firma(i, m)), "feescenaa")
for n, (num, pal, sub) in enumerate([("I", "No cambia", "Hebreos 13:8"), ("II", "No depende de ti", "2 Timoteo 2:13")]):
    i = base_fe(n+2); i = texto(i, num, T, 300, W//2, 400, m["acc"], 230)
    l = capa(); d = ImageDraw.Draw(l); d.line((W//2-160, 600, W//2+160, 600), fill=hexrgb(m["acc2"], 200), width=3); i = Image.alpha_composite(i, l)
    i = texto(i, pal, T, 84, W//2, 1360, m["ink"], 235); i = texto(i, sub, "Lora-400i.ttf", 44, W//2, 1450, m["acc2"], 190)
    guardar(vineta(firma(i, m)), "feescena" + "bc"[n])
# amanecer + versículo
i = lienzo([(0, "#1B2340"), (.45, "#5A3E6B"), (.62, "#D9824A"), (1, "#F3D58A")])
i = glow(i, W//2, 640, 260, "#FFE9A8", 255, 60); i = rayos(i, W//2, 640, "#FFF3C9", 22, 45)
i = texto(i, "III", T, 160, W//2, 250, m["ink"], 230)
l = capa(); d = ImageDraw.Draw(l); d.rounded_rectangle((90, 1240, W-90, 1640), 40, fill=hexrgb("#1F2A44", 200)); i = Image.alpha_composite(i, l)
i = texto(i, "“Nuevas son cada mañana;", "Lora-400i.ttf", 58, W//2, 1360, m["ink"]); i = texto(i, "grande es tu fidelidad.”", "Lora-400i.ttf", 58, W//2, 1440, m["ink"])
i = texto(i, "Lamentaciones 3:23 · RVR1960", C, 38, W//2, 1550, m["acc2"]); guardar(firma(i, m), "feescenad")
i = base_fe(9); i = glow(i, W//2, 470, 230, m["acc"], 200, 50)
l = capa(); d = ImageDraw.Draw(l); d.rectangle((W//2-14, 300, W//2+14, 640), fill=hexrgb("#FFF3C9", 240)); d.rectangle((W//2-110, 390, W//2+110, 418), fill=hexrgb("#FFF3C9", 240)); i = Image.alpha_composite(i, l)
i = texto(i, "Amén", T, 120, W//2, 1380, m["acc2"]); guardar(vineta(firma(i, m)), "feescenae")

# ---------- DINERO ----------
m = MARCAS["dinero"]; T, C = m["titulo"], m["cuerpo"]; G, Y = m["acc"], m["acc2"]
def base_d(seed):
    i = lienzo([(0, "#0A0F0C"), (.5, m["bg"]), (1, "#0B1A12")])
    i = glow(i, 900, 200, 380, G, 70); i = glow(i, 150, 1750, 380, G, 60)
    l = capa(); d = ImageDraw.Draw(l)
    for x in range(0, W, 90): d.line((x, 0, x, H), fill=(255, 255, 255, 10))
    for y in range(0, H, 90): d.line((0, y, W, y), fill=(255, 255, 255, 10))
    return Image.alpha_composite(i, l)
def billete(i, x, y, w, h, ang, a=255):
    b = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
    d.rounded_rectangle((0, 0, w-1, h-1), 18, fill=(46, 125, 72, a), outline=(160, 230, 170, a), width=5)
    d.ellipse((w//2-h//3, h//6, w//2+h//3, h-h//6), outline=(200, 255, 210, a), width=5)
    d.text((w//2, h//2), "$", font=font(T, int(h*.5)), fill=(220, 255, 225, a), anchor="mm")
    for cx in (60, w-60): d.text((cx, 50), "100", font=font(T, 44), fill=(220, 255, 225, a), anchor="mm")
    b = b.rotate(ang, expand=True, resample=Image.BICUBIC); i.alpha_composite(b, (x, y)); return i
i = base_d(1)
for k, (x, y, a) in enumerate([(120, 180, -14), (420, 300, 9), (260, 470, -4)]): i = billete(i, x, y, 560, 260, a)
i = texto(i, "REMESAS 2026", T, 120, W//2, 1380, Y); guardar(firma(i, m), "dineroescenaa")
i = base_d(2); i = texto(i, "1%", T, 520, W//2, 430, G, 120, 30); i = texto(i, "1%", T, 520, W//2, 430, G)
i = texto(i, "DESDE EL 1 DE ENERO DE 2026", T, 72, W//2, 1380, m["ink"]); guardar(firma(i, m), "dineroescenab")
i = base_d(3); i = billete(i, 160, 200, 600, 280, -8); i = billete(i, 300, 360, 600, 280, 6)
l = capa(); d = ImageDraw.Draw(l); d.rounded_rectangle((250, 1300, 830, 1440), 30, fill=hexrgb("#E8553D", 235)); i = Image.alpha_composite(i, l)
i = texto(i, "EFECTIVO = 1%", T, 96, W//2, 1372, "#FFFFFF"); guardar(firma(i, m), "dineroescenac")
i = base_d(4); c = Image.new("RGBA", (640, 400), (0, 0, 0, 0)); d = ImageDraw.Draw(c)
d.rounded_rectangle((0, 0, 639, 399), 36, fill=(30, 30, 30, 255), outline=hexrgb(G), width=6); d.rounded_rectangle((60, 120, 170, 200), 12, fill=hexrgb(Y))
d.text((60, 280), "•••• 2026", font=font(C, 48), fill=(230, 230, 230, 255)); d.text((580, 60), "DÉBITO", font=font(T, 52), fill=hexrgb(G), anchor="ra")
c = c.rotate(-6, expand=True, resample=Image.BICUBIC); i.alpha_composite(c, (200, 180))
l = capa(); d = ImageDraw.Draw(l); d.rounded_rectangle((210, 1300, 870, 1440), 30, fill=hexrgb(G, 235)); i = Image.alpha_composite(i, l)
i = texto(i, "BANCO O TARJETA = 0%", T, 84, W//2, 1372, "#0A0F0C"); guardar(firma(i, m), "dineroescenad")
i = base_d(5); i = texto(i, "$500", T, 300, W//2, 330, m["ink"]); l = capa(); d = ImageDraw.Draw(l); d.polygon([(W//2-50, 490), (W//2+50, 490), (W//2, 560)], fill=hexrgb(G)); i = Image.alpha_composite(i, l)
i = texto(i, "$5 DE AHORRO", T, 150, W//2, 1380, Y); guardar(firma(i, m), "dineroescenae")
