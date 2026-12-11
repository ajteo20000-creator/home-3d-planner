# 'Rray Hair' 워드마크: 로고 원본 + 로고의 a·r 글자 그대로 + 같은 굵기로 그린 H·i
from PIL import Image, ImageDraw
S=3; SS=4
logo=Image.open('salon-brand/logo-rray.png').convert('RGBA'); W0,H0=logo.size
x=440; Hw=96; st=14; gap=7
A=(193,287); R=(115,194)
top,base=64,217
total=x+Hw+gap+(A[1]-A[0]+1)+gap+st+gap+(R[1]-R[0]+1)+4
out=Image.new('RGBA',(total*S,H0*S),(0,0,0,0))
out.alpha_composite(logo.resize((W0*S,H0*S),Image.LANCZOS),(0,0))
L=Image.new('L',(total*S*SS,H0*S*SS),0); d=ImageDraw.Draw(L); k=S*SS
def rect(x0,y0,x1,y1): d.rectangle([x0*k,y0*k,x1*k-1,y1*k-1],fill=255)
rect(x,top,x+st,base); rect(x+Hw-st,top,x+Hw,base)
mid=(top+base)/2+6; rect(x,mid-st/2,x+Hw,mid+st/2)
def paste(rng,at,keep):
    g=logo.crop((rng[0],0,rng[1]+1,H0)); px=g.load()
    for yy in range(H0):
        for xx in range(g.size[0]):
            p=px[xx,yy]
            if p[0]>90 or not keep(rng[0]+xx,yy): px[xx,yy]=(0,0,0,0)
    out.alpha_composite(g.resize((g.size[0]*S,H0*S),Image.LANCZOS),(at*S,0))
    return at+rng[1]-rng[0]+1
cx=x+Hw+gap
cx=paste(A,cx,lambda X,Y: not (X<200 and Y<155))+gap
rect(cx,131,cx+st,base)
dr=st*0.62; dcy=104
d.ellipse([(cx+st/2-dr)*k,(dcy-dr)*k,(cx+st/2+dr)*k,(dcy+dr)*k],fill=255)
cx+=st+gap
paste(R,cx,lambda X,Y: not (X>=188 and Y>155))
blk=Image.new('RGBA',out.size,(0,0,0,255)); blk.putalpha(L.resize(out.size,Image.LANCZOS)); out.alpha_composite(blk)
out=out.crop(out.getbbox()); out.save('salon-brand/logo-rray-hair.png'); print(out.size)
bg=Image.new('RGBA',out.size,'white'); bg.alpha_composite(out); bg.convert('RGB').save('/tmp/claude-0/s/773084105606/scratchpad/wordmark.png')
