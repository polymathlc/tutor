import sys
from PIL import Image
d,out,h=sys.argv[1],sys.argv[2],int(sys.argv[3]); ims=[Image.open(d+'/'+n) for n in sys.argv[4:]]
ims=[i.resize((int(i.width*h/i.height),h)) for i in ims]
s=Image.new('RGB',(sum(i.width+8 for i in ims),h),'red'); x=0
for i in ims: s.paste(i,(x,0)); x+=i.width+8
s.save(out,quality=80); print(s.size)
