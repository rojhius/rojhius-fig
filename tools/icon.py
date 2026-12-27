import cairocffi as c, io
from PIL import Image
def draw(S):
    s=c.ImageSurface(c.FORMAT_ARGB32,S,S);x=c.Context(s);x.scale(S/256,S/256)
    # ficha redondeada
    r=58;x.new_sub_path()
    import math
    for cx,cy,a in((256-r,r,-90),(256-r,256-r,0),(r,256-r,90),(r,r,180)):x.arc(cx,cy,r,math.radians(a),math.radians(a+90))
    x.close_path();x.set_source_rgb(0xF6/255,0xE9/255,0xD8/255);x.fill()
    def fig(k):
        x.save();x.translate(128,146);x.scale(k,k);x.new_path();x.move_to(6,-104)
        x.curve_to(10,-62,78,-46,78,16);x.curve_to(78,60,42,84,0,84);x.curve_to(-42,84,-78,60,-78,16);x.curve_to(-78,-46,-14,-62,-10,-104);x.close_path();x.restore()
    fig(1);x.set_source_rgb(0x3B/255,0x1B/255,0x4A/255);x.fill()
    x.save();x.translate(0,8);fig(.76);x.restore();x.set_source_rgb(0xF9/255,0xC9/255,0xC4/255);x.fill()
    x.save();x.translate(0,16);fig(.56);x.restore();x.set_source_rgb(0xD9/255,0x2F/255,0x5F/255);x.fill()
    x.set_source_rgb(1,.86,.62)
    for px,py in((128,142),(110,160),(146,160),(100,180),(128,176),(156,180),(114,196),(142,196)):
        x.arc(px,py,4.6,0,7);x.fill()
    # hoja
    x.move_to(130,48);x.curve_to(142,14,184,10,212,26);x.curve_to(202,58,164,72,130,48);x.close_path();x.set_source_rgb(0x4F/255,0x9A/255,0x5B/255);x.fill()
    b=io.BytesIO();s.write_to_png(b);b.seek(0);return Image.open(b).convert('RGBA')
im=draw(512);im.save('app/icon.png')
draw(256).save('build/icon.ico',sizes=[(z,z) for z in(16,24,32,48,64,128,256)])
