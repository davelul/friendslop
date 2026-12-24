from PIL import Image
import sys
f=sys.argv[2:]
r=(len(f)+1)//2
s=Image.new('RGB',(1600,450*r))
for i,n in enumerate(f): s.paste(Image.open(f'shots/{n}.png').convert('RGB').resize((800,450)),((i%2)*800,(i//2)*450))
s.save(sys.argv[1],quality=88)
