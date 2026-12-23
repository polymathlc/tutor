import sys,glob,re,os
from PIL import Image
out,pat,dst,h,cols=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5])
f=sorted([x for x in glob.glob(out+'/*.jpg') if re.search(pat,x)],key=lambda x:int(os.path.basename(x).split('-')[0]))
im=[Image.open(x).convert('RGB') for x in f]; im=[i.resize((int(i.width*h/i.height),h),Image.LANCZOS) for i in im]
w=max(i.width for i in im)+8; rows=(len(im)+cols-1)//cols
s=Image.new('RGB',(w*cols,(h+8)*rows),'red')
for k,i in enumerate(im): s.paste(i,((k%cols)*w,(k//cols)*(h+8)))
s.save(dst); print(s.size,[os.path.basename(x) for x in f])
