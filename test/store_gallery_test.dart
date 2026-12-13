import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:easy_mandi/product.dart';
import 'package:easy_mandi/store_gallery.dart';

void main() {
  final onion = Product({'id':'onion','name':'Onion','category':'Vegetables','unit':'1 kg','price':40,'compareAtPrice':55,'emoji':'🧅','available':true});
  final potato = Product({'id':'potato','name':'Potato','category':'Vegetables','unit':'1 kg','price':35,'emoji':'🥔','available':false});

  test('Real comparison prices and secure photo URLs', () {
    expect(onion.savings,15);
    expect(onion.marketSavings(1),15);
    expect(onion.marketSavings(3),45);
    expect(potato.marketSavings(2),0);
    expect(potato.savings,0);
    expect(Product({'id':'x','name':'X','category':'Vegetables','unit':'kg','price':100,'compareAtPrice':80}).savings,0);
    expect(Product({'id':'y','name':'Y','category':'Vegetables','unit':'kg','price':40,'imageUrl':'http://example.com/img.jpg'}).imageUrl,'');
  });

  testWidgets('Category, favorite and Add controls are usable', (tester) async {
    final changes=<int>[],categories=<String>[],favorites=<String>[];
    await tester.pumpWidget(MaterialApp(home:Scaffold(body:SizedBox(height:600,width:400,child:StoreGallery(
      products:[onion,potato],
      categories:const ['All','Vegetables','Essentials'],
      selectedCategory:'All',quantities:const {},favorites:const {},
      onCategorySelected:categories.add,onProductTap:(_){},
      onQuantityChanged:(_,delta)=>changes.add(delta),
      onFavoriteTap:(p)=>favorites.add(p.id),
    )))));
    expect(find.byType(ListView),findsNWidgets(4));
    expect(tester.takeException(),isNull);
    expect(find.text('₹40'),findsOneWidget);
    expect(find.text('Market ₹55'),findsOneWidget);
    expect(find.text('Market saving ₹15'),findsOneWidget);
    expect(find.text('Sold out'),findsOneWidget);
    await tester.tap(find.text('ADD'));
    expect(changes,[1]);
    await tester.tap(find.byIcon(Icons.favorite_border).first);
    expect(favorites,['onion']);
    await tester.tap(find.text('Vegetables'));
    expect(categories,['Vegetables']);
  });

  testWidgets('Category rail and three product columns scroll independently', (tester) async {
    final products=List.generate(24,(i)=>Product({
      'id':'p$i','name':'Product $i','category':'Vegetables',
      'unit':'1 kg','price':40,'emoji':'🥔','available':true,
    }));
    final categories=['All',...List.generate(20,(i)=>'Category $i')];
    await tester.pumpWidget(MaterialApp(home:Scaffold(body:Align(
      alignment:Alignment.topLeft,
      child:SizedBox(height:400,width:360,child:StoreGallery(
        products:products,categories:categories,selectedCategory:'All',
        quantities:const {},favorites:const {},
        onCategorySelected:(_){},onProductTap:(_){},
        onQuantityChanged:(_product,_delta){},onFavoriteTap:(_){},
      )),
    ))));
    final lists=find.byType(ListView);
    expect(lists,findsNWidgets(4));
    ScrollPosition position(int index)=>tester.state<ScrollableState>(
      find.descendant(of:lists.at(index),matching:find.byType(Scrollable)).first,
    ).position;
    for(var index=0;index<4;index++){
      final before=List.generate(4,(i)=>position(i).pixels);
      await tester.drag(lists.at(index),const Offset(0,-160));
      await tester.pumpAndSettle();
      expect(position(index).pixels,greaterThan(before[index]));
      for(var other=0;other<4;other++){
        if(other!=index)expect(position(other).pixels,before[other]);
      }
      expect(tester.takeException(),isNull);
    }
  });
}
